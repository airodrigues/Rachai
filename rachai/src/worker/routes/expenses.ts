import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { DEFAULT_CATEGORY, PAYMENT_CATEGORY } from "../../shared/categories";
import { formatMoney } from "../../shared/money";
import { firstOccurrenceAfter } from "../../shared/recurrence";
import {
  expenseInputSchema,
  paymentInputSchema,
  settleAllSchema,
  type ActivityKind,
  type ExpenseList,
} from "../../shared/schemas";
import { computeSplit, validatePaid, type SplitError } from "../../shared/split";
import { requireUser } from "../auth/middleware";
import { expenses, groups, shares, type ExpenseRow } from "../db/schema";
import { fail, readBody, type AppEnv, type Ctx } from "../lib/http";
import { newId, now, sha256Hex } from "../lib/ids";
import { recordActivity } from "../lib/activity";
import { pushCtx } from "../lib/push";
import { todayInBrazil } from "../lib/recurrence";
import { expensesWithShares, isMember, memberIds, pairBalances, peopleByIds } from "../lib/ledger";
import { areFriends } from "../lib/people";

export const expenseRoutes = new Hono<AppEnv>();
expenseRoutes.use(requireUser);

type ShareValues = { userId: string; paidMinor: number; owedMinor: number };

const LIST_LIMIT = 300;

function splitMessage(error: SplitError, diff: number | undefined, currency: string, what: "pago" | "dividido"): string {
  const money = (n: number) => formatMoney(Math.abs(n), currency);
  switch (error) {
    case "no_people":
      return what === "pago" ? "Diga quem pagou." : "Escolha pelo menos uma pessoa para dividir.";
    case "sum_mismatch":
      return (diff ?? 0) > 0
        ? `Faltam ${money(diff!)} para fechar o valor ${what}.`
        : `O valor ${what} passa do total em ${money(diff ?? 0)}.`;
    case "percent_mismatch": {
      const pct = (Math.abs(diff ?? 0) / 100).toLocaleString("pt-BR");
      return (diff ?? 0) > 0 ? `Faltam ${pct}% para fechar 100%.` : `Os percentuais passam de 100% em ${pct}%.`;
    }
    case "adjustment_exceeds":
      return "Os ajustes somam mais do que o total da despesa.";
    case "negative":
      return "Há um valor negativo ou quebrado na divisão.";
    case "invalid_cost":
      return "O valor da despesa precisa ser maior que zero.";
  }
}

/**
 * Confere o contexto: em grupo, todos precisam ser membros; fora de grupo, quem
 * lança precisa participar e os demais precisam ser amigos dele.
 */
export async function checkContext(c: Ctx, groupId: string | null, participantIds: string[]): Promise<void> {
  const db = c.var.db;
  const me = c.var.user.id;
  if (groupId !== null) {
    const g = (await db.select().from(groups).where(eq(groups.id, groupId)).limit(1))[0];
    if (!g || !(await isMember(db, groupId, me))) fail("not_found", "Grupo não encontrado.");
    if (g.deletedAt !== null) fail("gone", "Este grupo foi excluído.");
    const members = new Set(await memberIds(db, groupId));
    if (!participantIds.every((id) => members.has(id))) fail("invalid", "Há alguém na despesa que não está no grupo.");
    return;
  }
  if (!participantIds.includes(me)) fail("invalid", "Fora de grupo, você precisa fazer parte da despesa.");
  if (participantIds.length < 2) fail("invalid", "Uma despesa precisa de pelo menos duas pessoas.");
  for (const id of participantIds) {
    if (id !== me && !(await areFriends(db, me, id))) fail("invalid", "Há alguém na despesa que não está na sua lista de amigos.");
  }
}

export async function loadVisible(c: Ctx, id: string): Promise<{ expense: ExpenseRow; shareRows: ShareValues[] }> {
  const db = c.var.db;
  const me = c.var.user.id;
  const e = (await db.select().from(expenses).where(eq(expenses.id, id)).limit(1))[0];
  if (!e) fail("not_found", "Despesa não encontrada.");
  const shareRows = await db.select().from(shares).where(eq(shares.expenseId, id));
  const involved = shareRows.some((s) => s.userId === me);
  if (!involved && !(e.groupId !== null && (await isMember(db, e.groupId, me)))) fail("not_found", "Despesa não encontrada.");
  return { expense: e, shareRows };
}

/** Avisa no feed todos os envolvidos na despesa e, se for de grupo, os membros do grupo. */
export async function announce(
  c: Ctx,
  expenseId: string,
  kind: ActivityKind,
  extra: { text?: string } = {},
  alsoNotify: string[] = [],
): Promise<void> {
  const db = c.var.db;
  const e = (await db.select().from(expenses).where(eq(expenses.id, expenseId)).limit(1))[0];
  if (!e) return;
  const shareRows = await db.select({ userId: shares.userId }).from(shares).where(eq(shares.expenseId, expenseId));
  const recipients = new Set([...shareRows.map((s) => s.userId), ...alsoNotify]);
  let groupName: string | undefined;
  if (e.groupId) {
    for (const m of await memberIds(db, e.groupId)) recipients.add(m);
    groupName = (await db.select({ name: groups.name }).from(groups).where(eq(groups.id, e.groupId)))[0]?.name;
  }
  await recordActivity(db, {
    actorId: c.var.user.id,
    kind,
    recipients,
    expenseId,
    groupId: e.groupId,
    data: { description: e.description, costMinor: e.costMinor, currency: e.currencyCode, groupName, ...extra },
  }, pushCtx(c));
}

async function reply(c: Ctx, id: string) {
  const { expense, shareRows } = await loadVisible(c, id);
  const dto = (await expensesWithShares(c.var.db, [expense]))[0]!;
  const people = await peopleByIds(c.var.db, [...shareRows.map((s) => s.userId), expense.createdBy]);
  return c.json({ expense: dto, people });
}

/** Mesmo `guid` de novo é reenvio: devolve a despesa que já existe em vez de duplicar. */
async function existingByGuid(c: Ctx, guid: string): Promise<ExpenseRow | null> {
  const e = (await c.var.db.select().from(expenses).where(eq(expenses.guid, guid)).limit(1))[0];
  if (!e) return null;
  if (e.createdBy !== c.var.user.id) fail("conflict", "Identificador de despesa já usado.");
  return e;
}

expenseRoutes.get("/", async (c) => {
  const db = c.var.db;
  const me = c.var.user.id;
  const groupId = c.req.query("groupId");
  const friendId = c.req.query("friendId");
  const withDeleted = c.req.query("deleted") === "1";
  const mine = db.select({ id: shares.expenseId }).from(shares).where(eq(shares.userId, me));

  let where;
  if (groupId) {
    if (!(await isMember(db, groupId, me))) fail("not_found", "Grupo não encontrado.");
    where = eq(expenses.groupId, groupId);
  } else if (friendId) {
    const theirs = db.select({ id: shares.expenseId }).from(shares).where(eq(shares.userId, friendId));
    where = and(inArray(expenses.id, mine), inArray(expenses.id, theirs));
  } else {
    where = inArray(expenses.id, mine);
  }

  const rows = await db
    .select({ expense: expenses, groupDeletedAt: groups.deletedAt })
    .from(expenses)
    .leftJoin(groups, eq(groups.id, expenses.groupId))
    .where(withDeleted ? where : and(where, isNull(expenses.deletedAt)))
    .orderBy(desc(expenses.date), desc(expenses.createdAt))
    .limit(LIST_LIMIT);

  // despesa de grupo excluído só aparece quando o próprio grupo é consultado
  const visible = rows.filter((r) => groupId || r.groupDeletedAt === null).map((r) => r.expense);
  const list = await expensesWithShares(db, visible);
  const ids = new Set<string>();
  for (const e of list) {
    ids.add(e.createdBy);
    for (const s of e.shares) ids.add(s.userId);
  }
  const body: ExpenseList = { expenses: list, people: await peopleByIds(db, ids), truncated: rows.length === LIST_LIMIT };
  return c.json(body);
});

expenseRoutes.post("/", async (c) => {
  const body = await readBody(c, expenseInputSchema);
  const again = await existingByGuid(c, body.guid);
  if (again) return reply(c, again.id);

  const paid = validatePaid(body.costMinor, body.paid);
  if (!paid.ok) fail("invalid", splitMessage(paid.error, paid.diffMinor, body.currencyCode, "pago"), { field: "paid" });
  const split = computeSplit(body.costMinor, body.split);
  if (!split.ok) fail("invalid", splitMessage(split.error, split.diffMinor, body.currencyCode, "dividido"), { field: "split" });

  const participants = [...new Set([...Object.keys(paid.paid), ...Object.keys(split.owed)])];
  const groupId = body.groupId ?? null;
  await checkContext(c, groupId, participants);

  const db = c.var.db;
  const t = now();
  const id = newId();
  await db.batch([
    db.insert(expenses).values({
      id,
      guid: body.guid,
      groupId,
      description: body.description,
      costMinor: body.costMinor,
      currencyCode: body.currencyCode,
      date: body.date,
      categoryId: body.categoryId ?? DEFAULT_CATEGORY,
      notes: body.notes?.trim() || null,
      splitType: body.split.type,
      splitInput: JSON.stringify(body.split),
      repeatInterval: body.repeatInterval ?? "never",
      nextRepeatDate: firstOccurrenceAfter(body.date, body.repeatInterval ?? "never", todayInBrazil()),
      createdBy: c.var.user.id,
      createdAt: t,
      updatedAt: t,
    }),
    ...participants.map((userId) =>
      db.insert(shares).values({
        expenseId: id,
        userId,
        paidMinor: paid.paid[userId] ?? 0,
        owedMinor: split.owed[userId] ?? 0,
      }),
    ),
    ...(groupId ? [db.update(groups).set({ updatedAt: t }).where(eq(groups.id, groupId))] : []),
  ]);
  await announce(c, id, "expense_created");
  return reply(c, id);
});

expenseRoutes.get("/:id", (c) => reply(c, c.req.param("id")));

expenseRoutes.put("/:id", async (c) => {
  const id = c.req.param("id");
  const { expense, shareRows: before } = await loadVisible(c, id);
  if (expense.deletedAt !== null) fail("gone", "Esta despesa foi excluída. Restaure para poder editar.");
  if (expense.isPayment) fail("invalid", "Acerto não é editável. Exclua e registre de novo.");
  const body = await readBody(c, expenseInputSchema);
  if (body.version === undefined) fail("invalid", "Faltou a versão da despesa.");
  if (body.version !== expense.version) {
    fail("conflict", "Alguém alterou esta despesa enquanto você editava. Confira e tente de novo.");
  }

  const paid = validatePaid(body.costMinor, body.paid);
  if (!paid.ok) fail("invalid", splitMessage(paid.error, paid.diffMinor, body.currencyCode, "pago"), { field: "paid" });
  const split = computeSplit(body.costMinor, body.split);
  if (!split.ok) fail("invalid", splitMessage(split.error, split.diffMinor, body.currencyCode, "dividido"), { field: "split" });
  const participants = [...new Set([...Object.keys(paid.paid), ...Object.keys(split.owed)])];
  // o contexto (grupo ou fora de grupo) não muda na edição
  await checkContext(c, expense.groupId, participants);

  const db = c.var.db;
  const me = c.var.user.id;
  const t = now();
  const next = expense.version + 1;
  // Repetição: se intervalo e data não mudaram, a agenda fica como está. Se mudaram, a próxima
  // ocorrência é a primeira depois de hoje; recalcular a partir da data original faria o
  // agendador criar de uma vez todas as ocorrências "atrasadas" do novo ritmo.
  const repeatInterval = body.repeatInterval ?? expense.repeatInterval;
  const sameSchedule = repeatInterval === expense.repeatInterval && body.date === expense.date;
  const nextRepeatDate = sameSchedule ? expense.nextRepeatDate : firstOccurrenceAfter(body.date, repeatInterval, todayInBrazil());
  // Edição atômica, em SQL direto no D1: as partes só são trocadas se a linha da despesa
  // foi mesmo atualizada por esta requisição. Se outra edição ganhou a corrida, o UPDATE
  // não casa, o guarda `won` fica falso e nada mais muda.
  const d1 = c.env.DB;
  const won = "EXISTS (SELECT 1 FROM expenses WHERE id = ?1 AND version = ?2 AND updated_at = ?3 AND updated_by = ?4)";
  await d1.batch([
    d1
      .prepare(
        `UPDATE expenses SET description = ?1, cost_minor = ?2, currency_code = ?3, date = ?4, category_id = ?5,
           notes = ?6, split_type = ?7, split_input = ?8, updated_by = ?9, updated_at = ?10, version = ?11,
           repeat_interval = ?14, next_repeat_date = ?15
         WHERE id = ?12 AND version = ?13`,
      )
      .bind(
        body.description,
        body.costMinor,
        body.currencyCode,
        body.date,
        body.categoryId ?? expense.categoryId,
        body.notes?.trim() || null,
        body.split.type,
        JSON.stringify(body.split),
        me,
        t,
        next,
        id,
        body.version,
        repeatInterval,
        nextRepeatDate,
      ),
    d1.prepare(`DELETE FROM shares WHERE expense_id = ?1 AND ${won}`).bind(id, next, t, me),
    ...participants.map((userId) =>
      d1
        .prepare(`INSERT INTO shares (expense_id, user_id, paid_minor, owed_minor) SELECT ?1, ?5, ?6, ?7 WHERE ${won}`)
        .bind(id, next, t, me, userId, paid.paid[userId] ?? 0, split.owed[userId] ?? 0),
    ),
  ]);

  const after = (await db.select().from(expenses).where(eq(expenses.id, id)))[0]!;
  if (after.version !== next || after.updatedAt !== t || after.updatedBy !== me) {
    fail("conflict", "Alguém alterou esta despesa enquanto você editava. Confira e tente de novo.");
  }
  // quem foi tirado da despesa nesta edição também precisa ficar sabendo
  await announce(c, id, "expense_updated", {}, before.map((s) => s.userId));
  return reply(c, id);
});

async function setDeleted(c: Ctx, deleted: boolean) {
  const id = c.req.param("id") ?? "";
  const { expense } = await loadVisible(c, id);
  const t = now();
  if ((expense.deletedAt !== null) !== deleted) {
    await c.var.db
      .update(expenses)
      .set({
        deletedAt: deleted ? t : null,
        deletedBy: deleted ? c.var.user.id : null,
        updatedAt: t,
        version: sql`${expenses.version} + 1`,
      })
      .where(eq(expenses.id, id));
    await announce(c, id, deleted ? "expense_deleted" : "expense_restored");
  }
  return reply(c, id);
}

expenseRoutes.delete("/:id", (c) => setDeleted(c, true));
expenseRoutes.post("/:id/restore", (c) => setDeleted(c, false));

/* ---------- Acertos ---------- */

export const paymentRoutes = new Hono<AppEnv>();
paymentRoutes.use(requireUser);

/** Acerto: `from` entregou dinheiro a `to`. É gravado como despesa em que `from` pagou e `to` deve. */
paymentRoutes.post("/", async (c) => {
  const body = await readBody(c, paymentInputSchema);
  const again = await existingByGuid(c, body.guid);
  if (again) return reply(c, again.id);
  if (body.fromUserId === body.toUserId) fail("invalid", "Quem paga e quem recebe precisam ser pessoas diferentes.");

  const groupId = body.groupId ?? null;
  await checkContext(c, groupId, [body.fromUserId, body.toUserId]);

  const db = c.var.db;
  const t = now();
  const id = newId();
  await db.batch([
    db.insert(expenses).values({
      id,
      guid: body.guid,
      groupId,
      description: "Acerto",
      costMinor: body.amountMinor,
      currencyCode: body.currencyCode,
      date: body.date,
      categoryId: PAYMENT_CATEGORY,
      notes: body.notes?.trim() || null,
      isPayment: true,
      splitType: "payment",
      createdBy: c.var.user.id,
      createdAt: t,
      updatedAt: t,
    }),
    db.insert(shares).values({ expenseId: id, userId: body.fromUserId, paidMinor: body.amountMinor, owedMinor: 0 }),
    db.insert(shares).values({ expenseId: id, userId: body.toUserId, paidMinor: 0, owedMinor: body.amountMinor }),
    ...(groupId ? [db.update(groups).set({ updatedAt: t }).where(eq(groups.id, groupId))] : []),
  ]);
  await announce(c, id, "payment_created");
  return reply(c, id);
});

/**
 * Acertar tudo com uma pessoa: um acerto para cada contexto (fora de grupo e cada
 * grupo) e moeda em que haja saldo entre os dois, deixando o saldo total em zero.
 */
paymentRoutes.post("/settle-all", async (c) => {
  const body = await readBody(c, settleAllSchema);
  const db = c.var.db;
  const me = c.var.user.id;
  const open = (await pairBalances(db, me)).filter((p) => p.otherId === body.friendId && p.amountMinor !== 0);
  if (open.length === 0) fail("invalid", "Vocês já estão quites.");

  // Marca do estado lido: se outra pessoa acertar ao mesmo tempo, as duas requisições viram
  // o mesmo saldo e produzem o mesmo `guid`; a segunda esbarra no índice único e não grava.
  const mine = db.select({ id: shares.expenseId }).from(shares).where(eq(shares.userId, me));
  const theirs = db.select({ id: shares.expenseId }).from(shares).where(eq(shares.userId, body.friendId));
  const latest = await db
    .select({ at: sql<number>`coalesce(max(${expenses.updatedAt}), 0)`, n: sql<number>`count(*)` })
    .from(expenses)
    .where(and(inArray(expenses.id, mine), inArray(expenses.id, theirs)));
  const mark = `${latest[0]?.at ?? 0}:${latest[0]?.n ?? 0}`;
  const pair = [me, body.friendId].sort().join(":");

  const t = now();
  let created = 0;
  for (const p of open) {
    const id = newId();
    const guid = `acerto-${(await sha256Hex(`${pair}:${p.groupId ?? "-"}:${p.currency}:${p.amountMinor}:${mark}`)).slice(0, 48)}`;
    // saldo positivo: a outra pessoa me deve, então é ela quem paga
    const from = p.amountMinor > 0 ? p.otherId : me;
    const to = p.amountMinor > 0 ? me : p.otherId;
    const amount = Math.abs(p.amountMinor);
    const already = (await db.select({ id: expenses.id }).from(expenses).where(eq(expenses.guid, guid)).limit(1))[0];
    if (already) continue;
    try {
      await db.batch([
      db.insert(expenses).values({
        id,
        guid,
        groupId: p.groupId,
        description: "Acerto",
        costMinor: amount,
        currencyCode: p.currency,
        date: body.date,
        categoryId: PAYMENT_CATEGORY,
        isPayment: true,
        splitType: "payment",
        creationMethod: "settle_all",
        createdBy: me,
        createdAt: t,
        updatedAt: t,
      }),
      db.insert(shares).values({ expenseId: id, userId: from, paidMinor: amount, owedMinor: 0 }),
      db.insert(shares).values({ expenseId: id, userId: to, paidMinor: 0, owedMinor: amount }),
      ]);
    } catch (err) {
      // perdeu a corrida para o mesmo acerto feito por outra requisição: já está acertado
      if (String(err).includes("UNIQUE")) continue;
      throw err;
    }
    await announce(c, id, "payment_created");
    created++;
  }
  return c.json({ created });
});
