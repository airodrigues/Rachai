import { and, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import {
  addMemberSchema,
  createGroupSchema,
  updateGroupSchema,
  type GroupDetail,
  type GroupSummary,
} from "../../shared/schemas";
import { requireUser } from "../auth/middleware";
import { friendships, groupMembers, groups, users, type GroupRow } from "../db/schema";
import { fail, readBody, type AppEnv, type Ctx } from "../lib/http";
import { newId, now } from "../lib/ids";
import {
  groupDebts,
  isMember,
  memberCounts,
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

function summary(g: GroupRow, memberCount: number, myBalances: GroupSummary["myBalances"]): GroupSummary {
  return {
    id: g.id,
    name: g.name,
    groupType: g.groupType,
    memberCount,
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
  const people = await peopleByIds(db, new Set([...ids, ...nets.keys()]));
  return {
    ...summary(g, ids.length, toMoney(nets.get(c.var.user.id) ?? new Map())),
    simplifyByDefault: g.simplifyByDefault,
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

  // líquido de quem está logado em cada grupo: basta somar as próprias partes
  const myNets = new Map<string, Map<string, number>>();
  for (const r of await rowsInvolving(db, me)) {
    if (r.groupId === null || r.userId !== me) continue;
    const byCur = myNets.get(r.groupId) ?? new Map<string, number>();
    byCur.set(r.currency, (byCur.get(r.currency) ?? 0) + r.paid - r.owed);
    myNets.set(r.groupId, byCur);
  }

  const all = rows.map((r) => summary(r.group, counts.get(r.group.id) ?? 0, toMoney(myNets.get(r.group.id) ?? new Map())));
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
  return c.json({ group: await detail(c, created) });
});

groupRoutes.get("/:id", async (c) => {
  const g = await loadGroup(c, { allowDeleted: true });
  return c.json({ group: await detail(c, g) });
});

groupRoutes.patch("/:id", async (c) => {
  const g = await loadGroup(c);
  const body = await readBody(c, updateGroupSchema);
  const updated = await c.var.db
    .update(groups)
    .set({
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.groupType !== undefined ? { groupType: body.groupType } : {}),
      ...(body.simplifyByDefault !== undefined ? { simplifyByDefault: body.simplifyByDefault } : {}),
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
  }
  return c.json({ group: await detail(c, g) });
});

groupRoutes.delete("/:id/members/:userId", async (c) => {
  const g = await loadGroup(c);
  const db = c.var.db;
  const userId = c.req.param("userId");
  if (!(await isMember(db, g.id, userId))) fail("not_found", "Esta pessoa não está no grupo.");
  const nets = netsByUser(await rowsOfGroup(db, g.id));
  if (toMoney(nets.get(userId) ?? new Map()).length > 0) {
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
