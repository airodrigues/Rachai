import { and, eq, isNull, ne, or } from "drizzle-orm";
import { Hono } from "hono";
import { inviteMessage, whatsappLink } from "../../shared/invite-text";
import { normalizePhone } from "../../shared/phone";
import { addPersonSchema, type InviteKind, type InviteLink, type Person } from "../../shared/schemas";
import { requireUser } from "../auth/middleware";
import { friendships, invites, users } from "../db/schema";
import { fail, readBody, type AppEnv, type Ctx } from "../lib/http";
import { newId, now, randomToken, sha256Hex } from "../lib/ids";
import { areFriends, ensureFriendship, friendOf, toPerson } from "../lib/people";

const INVITE_MS = 7 * 24 * 60 * 60 * 1000;
const RESET_MS = 60 * 60 * 1000;

export const peopleRoutes = new Hono<AppEnv>();
peopleRoutes.use(requireUser);

/** Amigos de quem está logado. */
peopleRoutes.get("/", async (c) => {
  const me = c.var.user.id;
  const rows = await c.var.db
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
  const people = rows.map((r) => toPerson(r.user)).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return c.json({ people });
});

/**
 * Adiciona alguém pelo nome e, se houver, celular. Mesmo número em qualquer
 * formato cai na mesma pessoa; sem número, é sempre uma pessoa nova.
 */
export async function addPersonFor(c: Ctx, body: { name: string; phone?: string | null }): Promise<{ person: Person; created: boolean }> {
  const me = c.var.user;
  let phone: string | null = null;
  if (body.phone != null && body.phone.trim() !== "") {
    phone = normalizePhone(body.phone);
    if (!phone) fail("invalid", "Celular inválido.", { field: "phone" });
    if (phone === me.phone) fail("invalid", "Este é o seu próprio número.", { field: "phone" });
    const existing = (await c.var.db.select().from(users).where(eq(users.phone, phone)).limit(1))[0];
    if (existing) {
      await ensureFriendship(c.var.db, me.id, existing.id);
      return { person: toPerson(existing), created: false };
    }
  }

  const t = now();
  const id = newId();
  await c.var.db.batch([
    c.var.db.insert(users).values({
      id,
      phone,
      name: body.name,
      registrationStatus: "dummy",
      createdBy: me.id,
      createdAt: t,
      updatedAt: t,
    }),
    c.var.db.insert(friendships).values({
      id: newId(),
      ...(me.id < id ? { userA: me.id, userB: id } : { userA: id, userB: me.id }),
      createdAt: t,
    }),
  ]);
  const created = (await c.var.db.select().from(users).where(eq(users.id, id)))[0]!;
  return { person: toPerson(created), created: true };
}

peopleRoutes.post("/", async (c) => {
  const body = await readBody(c, addPersonSchema);
  return c.json(await addPersonFor(c, body));
});

/**
 * Gera o link que a pessoa usa para criar a senha (convite) ou trocá-la
 * (redefinição). Quem gera o link o vê, então redefinir a senha de uma conta
 * já ativa fica restrito ao dono e a quem adicionou aquela pessoa.
 */
peopleRoutes.post("/:id/invite", async (c) => {
  const me = c.var.user;
  const targetId = c.req.param("id");
  const target = (await c.var.db.select().from(users).where(eq(users.id, targetId)).limit(1))[0];
  if (!target || target.id === me.id || !(await areFriends(c.var.db, me.id, target.id))) {
    fail("not_found", "Pessoa não encontrada.");
  }
  if (!target.phone) fail("invalid", "Cadastre o celular desta pessoa para poder convidá-la.");

  const kind: InviteKind = target.registrationStatus === "confirmed" ? "reset" : "invite";
  // Quem gera o link o vê e poderia abri-lo no lugar da pessoa. Por isso tanto o convite
  // quanto a redefinição ficam restritos a quem adicionou aquela pessoa e ao dono: virar
  // amigo de alguém (o que não pede aceite) não dá o direito de criar a senha dela.
  const allowed = !target.isOwner && (me.isOwner || target.createdBy === me.id);
  if (!allowed) {
    fail(
      "forbidden",
      kind === "reset"
        ? "Só quem adicionou esta pessoa pode enviar um link de nova senha."
        : "Só quem adicionou esta pessoa pode enviar o convite.",
    );
  }

  const token = randomToken();
  const t = now();
  await c.var.db.batch([
    // um link novo aposenta os anteriores ainda não usados
    c.var.db
      .update(invites)
      .set({ usedAt: t })
      .where(and(eq(invites.userId, target.id), isNull(invites.usedAt))),
    c.var.db.insert(invites).values({
      id: newId(),
      tokenHash: await sha256Hex(token),
      userId: target.id,
      createdBy: me.id,
      kind,
      expiresAt: t + (kind === "reset" ? RESET_MS : INVITE_MS),
      createdAt: t,
    }),
    c.var.db
      .update(users)
      .set({ registrationStatus: "invited", updatedAt: t })
      .where(and(eq(users.id, target.id), ne(users.registrationStatus, "confirmed"))),
  ]);

  const url = `${new URL(c.req.url).origin}/convite/${token}`;
  const link: InviteLink = { url, whatsappUrl: whatsappLink(target.phone, inviteMessage(kind, me.name, url)), kind };
  return c.json(link);
});
