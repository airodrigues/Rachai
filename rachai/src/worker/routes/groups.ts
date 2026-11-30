import { and, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import {
  addMemberSchema,
  createGroupSchema,
  notesSchema,
  updateGroupSchema,
  type GroupDetail,
  type GroupSummary,
} from "../../shared/schemas";
import { splitUserIds, type SplitInput } from "../../shared/split";
import { parseWhatsappGroupLink } from "../../shared/whatsapp";
import { requireUser } from "../auth/middleware";
import { friendships, groupMembers, groups, users, type GroupRow } from "../db/schema";
import { fail, readBody, type AppEnv, type Ctx } from "../lib/http";
import { recordActivity } from "../lib/activity";
import { pushCtx } from "../lib/push";
import { newId, now, randomToken } from "../lib/ids";
import {
  groupDebts,
  isMember,
  memberCounts,
  memberNamesByGroup,
  memberIds,
  netsByUser,
  peopleByIds,
  rowsInvolving,
  rowsOfGroup,
  toMoney,
} from "../lib/ledger";
import { areFriends, orderedPair } from "../lib/people";

export const groupRoutes = new Hono<AppEnv>();
groupRoutes.use(requireUser);

function summary(g: GroupRow, memberCount: number, memberNames: string[], myBalances: GroupSummary["myBalances"]): GroupSummary {
  return {
    id: g.id,
    name: g.name,
    groupType: g.groupType,
    memberCount,
    memberNames,
    myBalances,
    deletedAt: g.deletedAt,
    version: g.version,
  };
}

/** Carrega o grupo exigindo que quem pede seja membro. Grupo de outros é "não encontrado". */
async function loadGroup(c: Ctx, opts: { allowDeleted?: boolean } = {}): Promise<GroupRow> {
  const id = c.req.param("id") ?? "";
  const g = (await c.var.db.select().from(groups).where(eq(groups.id, id)).limit(1))[0];
  if (!g || !(await isMember(c.var.db, id, c.var.user.id))) fail("not_found", "Grupo não encontrado.");
  if (g.deletedAt !== null && !opts.allowDeleted) fail("gone", "Este grupo foi excluído.");
  return g;
}

/** Quem divide grupo vira amigo: é assim que o saldo entre os dois aparece na lista de amigos. */
function friendshipInserts(c: Ctx, newcomer: string, others: string[]) {
  const t = now();
  return others
    .filter((o) => o !== newcomer)
    .map((o) =>
      c.var.db
        .insert(friendships)
        .values({ id: newId(), ...orderedPair(newcomer, o), createdAt: t })
        .onConflictDoNothing(),
    );
}

async function detail(c: Ctx, g: GroupRow): Promise<GroupDetail> {
  const db = c.var.db;
  const ids = await memberIds(db, g.id);
  const rows = g.deletedAt === null ? await rowsOfGroup(db, g.id) : [];
  const nets = netsByUser(rows);
  const people = await peopleByIds(db, new Set([...ids, ...nets.keys(), ...(g.whiteboardUpdatedBy ? [g.whiteboardUpdatedBy] : [])]));
  let defaultSplit: SplitInput | null = null;
  try {
    defaultSplit = g.defaultSplit ? (JSON.parse(g.defaultSplit) as SplitInput) : null;
  } catch {
    defaultSplit = null;
  }
  const outros = people
    .filter((p) => ids.includes(p.id) && p.id !== c.var.user.id)
    .map((p) => p.name)
    .sort((a, b) => a.localeCompare(b, "pt-BR"));
  return {
    ...summary(g, ids.length, outros, toMoney(nets.get(c.var.user.id) ?? new Map())),
    simplifyByDefault: g.simplifyByDefault,
    whatsappUrl: g.whatsappUrl,
    notes: {
      text: g.whiteboard ?? "",
      version: g.whiteboardVersion,
      updatedAt: g.whiteboardUpdatedAt,
      updatedByName: people.find((p) => p.id === g.whiteboardUpdatedBy)?.name ?? null,
    },
    inviteCode: g.inviteCode,
    defaultSplit,
    members: people.filter((p) => ids.includes(p.id)).map((p) => ({ ...p, balances: toMoney(nets.get(p.id) ?? new Map()) })),
    debts: groupDebts(rows, g.simplifyByDefault),
  };
}

groupRoutes.get("/", async (c) => {
  const db = c.var.db;
  const me = c.var.user.id;
  const rows = await db
    .select({ group: groups })
    .from(groupMembers)
    .innerJoin(groups, eq(groups.id, groupMembers.groupId))
    .where(eq(groupMembers.userId, me))
    .orderBy(desc(groups.updatedAt));
  const counts = await memberCounts(db, rows.map((r) => r.group.id));
  const names = await memberNamesByGroup(db, rows.map((r) => r.group.id), me);

  // líquido de quem está logado em cada grupo: basta somar as próprias partes
  const myNets = new Map<string, Map<string, number>>();
  for (const r of await rowsInvolving(db, me)) {
    if (r.groupId === null || r.userId !== me) continue;
    const byCur = myNets.get(r.groupId) ?? new Map<string, number>();
    byCur.set(r.currency, (byCur.get(r.currency) ?? 0) + r.paid - r.owed);
    myNets.set(r.groupId, byCur);
  }

  const all = rows.map((r) => summary(r.group, counts.get(r.group.id) ?? 0, names.get(r.group.id) ?? [], toMoney(myNets.get(r.group.id) ?? new Map())));
  return c.json({ groups: all.filter((g) => g.deletedAt === null), deleted: all.filter((g) => g.deletedAt !== null) });
});

groupRoutes.post("/", async (c) => {
  const body = await readBody(c, createGroupSchema);
  const db = c.var.db;
  const me = c.var.user.id;
  const others = [...new Set(body.memberIds)].filter((id) => id !== me);
  for (const id of others) {
    if (!(await areFriends(db, me, id))) fail("invalid", "Só dá para colocar no grupo quem está na sua lista de amigos.");
  }
  const t = now();
  const id = newId();
  const members = [me, ...others];
  const pairs: { a: string; b: string }[] = [];
  for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) pairs.push({ a: members[i]!, b: members[j]! });

  await db.batch([
    db.insert(groups).values({ id, name: body.name, groupType: body.groupType, createdBy: me, createdAt: t, updatedAt: t }),
    ...members.map((userId) => db.insert(groupMembers).values({ groupId: id, userId, addedBy: me, createdAt: t })),
    ...pairs.map((p) =>
      db
        .insert(friendships)
        .values({ id: newId(), ...orderedPair(p.a, p.b), createdAt: t })
        .onConflictDoNothing(),
    ),
  ]);
  const created = (await db.select().from(groups).where(eq(groups.id, id)))[0]!;
  await recordActivity(db, { actorId: me, kind: "group_created", recipients: members, groupId: id, data: { groupName: body.name } }, pushCtx(c));
  return c.json({ group: await detail(c, created) });
});

groupRoutes.get("/:id", async (c) => {
  const g = await loadGroup(c, { allowDeleted: true });
  return c.json({ group: await detail(c, g) });
});

groupRoutes.patch("/:id", async (c) => {
  const g = await loadGroup(c);
  const body = await readBody(c, updateGroupSchema);
  let whatsappUrl: string | null | undefined = undefined;
  if (body.whatsappUrl !== undefined) {
    whatsappUrl = body.whatsappUrl === null || body.whatsappUrl.trim() === "" ? null : parseWhatsappGroupLink(body.whatsappUrl);
    if (body.whatsappUrl && body.whatsappUrl.trim() !== "" && whatsappUrl === null) {
      fail("invalid", "Este link não parece um convite de grupo do WhatsApp (chat.whatsapp.com).", { field: "whatsappUrl" });
    }
  }
  if (body.defaultSplit) {
    // a divisão padrão só pode citar quem está no grupo
    const members = new Set(await memberIds(c.var.db, g.id));
    if (!splitUserIds(body.defaultSplit).every((u) => members.has(u))) {
      fail("invalid", "A divisão padrão cita alguém que não está no grupo.");
    }
  }
  const updated = await c.var.db
    .update(groups)
    .set({
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.groupType !== undefined ? { groupType: body.groupType } : {}),
      ...(body.simplifyByDefault !== undefined ? { simplifyByDefault: body.simplifyByDefault } : {}),
      ...(whatsappUrl !== undefined ? { whatsappUrl } : {}),
      ...(body.defaultSplit !== undefined ? { defaultSplit: body.defaultSplit ? JSON.stringify(body.defaultSplit) : null } : {}),
      updatedAt: now(),
      version: sql`${groups.version} + 1`,
    })
    .where(and(eq(groups.id, g.id), eq(groups.version, body.version)))
    .returning();
  if (updated.length === 0) fail("conflict", "Alguém alterou este grupo enquanto você editava. Confira e tente de novo.");
  return c.json({ group: await detail(c, updated[0]!) });
});

groupRoutes.post("/:id/members", async (c) => {
  const g = await loadGroup(c);
  const body = await readBody(c, addMemberSchema);
  const db = c.var.db;
  const me = c.var.user.id;
  const target = (await db.select().from(users).where(eq(users.id, body.personId)).limit(1))[0];
  if (!target || !(await areFriends(db, me, target.id))) fail("not_found", "Pessoa não encontrada na sua lista de amigos.");
  const current = await memberIds(db, g.id);
  if (!current.includes(target.id)) {
    const t = now();
    await db.batch([
      db.insert(groupMembers).values({ groupId: g.id, userId: target.id, addedBy: me, createdAt: t }),
      db.update(groups).set({ updatedAt: t }).where(eq(groups.id, g.id)),
      ...friendshipInserts(c, target.id, current),
    ]);
    await recordActivity(db, {
      actorId: me,
      kind: "group_joined",
      recipients: [...current, target.id],
      groupId: g.id,
      data: { groupName: g.name, personName: target.name },
    }, pushCtx(c));
  }
  return c.json({ group: await detail(c, g) });
});

groupRoutes.delete("/:id/members/:userId", async (c) => {
  const g = await loadGroup(c);
  const db = c.var.db;
  const userId = c.req.param("userId");
  if (!(await isMember(db, g.id, userId))) fail("not_found", "Esta pessoa não está no grupo.");
  const groupRows = await rowsOfGroup(db, g.id);
  const nets = netsByUser(groupRows);
  // líquido zerado não basta: quem deve 10 a um e tem 10 a receber de outro ainda tem contas abertas
  const hasDebts = groupDebts(groupRows, g.simplifyByDefault).some((d) => d.from === userId || d.to === userId);
  if (hasDebts || toMoney(nets.get(userId) ?? new Map()).length > 0) {
    fail("conflict", "Só dá para sair do grupo com o saldo zerado. Acerte as contas primeiro.");
  }
  await db.batch([
    db.delete(groupMembers).where(and(eq(groupMembers.groupId, g.id), eq(groupMembers.userId, userId))),
    db.update(groups).set({ updatedAt: now() }).where(eq(groups.id, g.id)),
  ]);
  if (userId === c.var.user.id) return c.json({ left: true });
  return c.json({ group: await detail(c, g) });
});

groupRoutes.delete("/:id", async (c) => {
  const g = await loadGroup(c);
  const t = now();
  const updated = await c.var.db
    .update(groups)
    .set({ deletedAt: t, deletedBy: c.var.user.id, updatedAt: t, version: sql`${groups.version} + 1` })
    .where(eq(groups.id, g.id))
    .returning();
  return c.json({ group: await detail(c, updated[0]!) });
});

groupRoutes.post("/:id/restore", async (c) => {
  const g = await loadGroup(c, { allowDeleted: true });
  const updated = await c.var.db
    .update(groups)
    .set({ deletedAt: null, deletedBy: null, updatedAt: now(), version: sql`${groups.version} + 1` })
    .where(eq(groups.id, g.id))
    .returning();
  return c.json({ group: await detail(c, updated[0]!) });
});

/* ---------- Notas do grupo ---------- */

groupRoutes.put("/:id/notes", async (c) => {
  const g = await loadGroup(c);
  const body = await readBody(c, notesSchema);
  const t = now();
  const updated = await c.var.db
    .update(groups)
    .set({
      whiteboard: body.text,
      whiteboardUpdatedAt: t,
      whiteboardUpdatedBy: c.var.user.id,
      whiteboardVersion: sql`${groups.whiteboardVersion} + 1`,
    })
    .where(and(eq(groups.id, g.id), eq(groups.whiteboardVersion, body.version)))
    .returning();
  if (updated.length === 0) {
    const atual = (await c.var.db.select().from(groups).where(eq(groups.id, g.id)))[0]!;
    // devolve o texto que ganhou, para a pessoa conciliar com o que escreveu
    return c.json(
      {
        error: "conflict",
        message: "Alguém salvou as notas enquanto você escrevia. Veja a versão nova antes de salvar.",
        notes: (await detail(c, atual)).notes,
      },
      409,
    );
  }
  return c.json({ group: await detail(c, updated[0]!) });
});

/* ---------- Link de convite do grupo ---------- */

groupRoutes.post("/:id/invite-link", async (c) => {
  const g = await loadGroup(c);
  const updated = await c.var.db
    .update(groups)
    .set({ inviteCode: randomToken().slice(0, 22) })
    .where(eq(groups.id, g.id))
    .returning();
  return c.json({ group: await detail(c, updated[0]!) });
});

groupRoutes.delete("/:id/invite-link", async (c) => {
  const g = await loadGroup(c);
  const updated = await c.var.db.update(groups).set({ inviteCode: null }).where(eq(groups.id, g.id)).returning();
  return c.json({ group: await detail(c, updated[0]!) });
});
