import { and, eq, inArray, or } from "drizzle-orm";
import { Hono } from "hono";
import type { BalancesOverview, FriendDetail } from "../../shared/schemas";
import { requireUser } from "../auth/middleware";
import { friendships, groups, users } from "../db/schema";
import { fail, type AppEnv } from "../lib/http";
import { pairBalances, peopleByIds, toMoney } from "../lib/ledger";
import { areFriends, friendOf, toPerson } from "../lib/people";

export const balanceRoutes = new Hono<AppEnv>();

function add(map: Map<string, number>, currency: string, amount: number) {
  map.set(currency, (map.get(currency) ?? 0) + amount);
}

/** Resumo geral: o saldo com cada amigo e o total por moeda. */
balanceRoutes.get("/balances", requireUser, async (c) => {
  const db = c.var.db;
  const me = c.var.user.id;
  const pairs = await pairBalances(db, me);

  const byOther = new Map<string, Map<string, number>>();
  const totals = new Map<string, number>();
  for (const p of pairs) {
    const m = byOther.get(p.otherId) ?? new Map<string, number>();
    add(m, p.currency, p.amountMinor);
    byOther.set(p.otherId, m);
    add(totals, p.currency, p.amountMinor);
  }

  const friendRows = await db
    .select({ user: users })
    .from(friendships)
    .innerJoin(
      users,
      or(
        and(eq(friendships.userA, me), eq(users.id, friendships.userB)),
        and(eq(friendships.userB, me), eq(users.id, friendships.userA)),
      ),
    )
    .where(friendOf(me));
  const people = new Map(friendRows.map((r) => [r.user.id, toPerson(r.user)]));
  // alguém com saldo que não está na lista de amigos também precisa aparecer
  const missing = [...byOther.keys()].filter((id) => !people.has(id));
  for (const p of await peopleByIds(db, missing)) people.set(p.id, p);

  const body: BalancesOverview = {
    friends: [...people.values()]
      .map((person) => ({ person, balances: toMoney(byOther.get(person.id) ?? new Map()) }))
      .sort((a, b) => a.person.name.localeCompare(b.person.name, "pt-BR")),
    totals: toMoney(totals),
  };
  return c.json(body);
});

/** Um amigo: saldo total e o saldo aberto por contexto (fora de grupo e cada grupo). */
balanceRoutes.get("/friends/:id", requireUser, async (c) => {
  const db = c.var.db;
  const me = c.var.user.id;
  const id = c.req.param("id");
  const pairs = (await pairBalances(db, me)).filter((p) => p.otherId === id);
  const person = (await db.select().from(users).where(eq(users.id, id)).limit(1))[0];
  if (!person || id === me || (pairs.length === 0 && !(await areFriends(db, me, id)))) {
    fail("not_found", "Pessoa não encontrada.");
  }

  const total = new Map<string, number>();
  const byContext = new Map<string, Map<string, number>>();
  for (const p of pairs) {
    add(total, p.currency, p.amountMinor);
    const key = p.groupId ?? "";
    const m = byContext.get(key) ?? new Map<string, number>();
    add(m, p.currency, p.amountMinor);
    byContext.set(key, m);
  }
  const groupIds = [...byContext.keys()].filter((k) => k !== "");
  const names = new Map<string, string>();
  if (groupIds.length > 0) {
    for (const g of await db.select({ id: groups.id, name: groups.name }).from(groups).where(inArray(groups.id, groupIds))) {
      names.set(g.id, g.name);
    }
  }

  const body: FriendDetail = {
    person: toPerson(person),
    balances: toMoney(total),
    contexts: [...byContext]
      .map(([key, m]) => ({
        groupId: key === "" ? null : key,
        groupName: key === "" ? null : (names.get(key) ?? null),
        balances: toMoney(m),
      }))
      .filter((ctx) => ctx.balances.length > 0),
  };
  return c.json(body);
});
