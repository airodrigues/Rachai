import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { normalizePhone } from "../../shared/phone";
import { setupSchema } from "../../shared/schemas";
import { hashPassword, itersFromEnv } from "../auth/password";
import { createSession, destroyUserSessions } from "../auth/session";
import { users } from "../db/schema";
import { fail, readBody, type AppEnv, type Ctx } from "../lib/http";
import { newId, now, safeEqual } from "../lib/ids";
import { toMe } from "../lib/people";

/**
 * Instalação: cria a conta do dono uma única vez. Protegida por SETUP_TOKEN
 * para que, numa URL pública, ninguém crie o dono antes de quem instalou.
 */
export const setupRoutes = new Hono<AppEnv>();

async function findOwner(c: Ctx) {
  const rows = await c.var.db.select().from(users).where(eq(users.isOwner, true)).limit(1);
  return rows[0] ?? null;
}

function checkToken(c: Ctx, token: string): void {
  const expected = c.env.SETUP_TOKEN;
  if (!expected || !safeEqual(token, expected)) fail("forbidden", "Código de instalação incorreto.");
}

setupRoutes.get("/status", async (c) => {
  return c.json({ needsSetup: (await findOwner(c)) === null });
});

setupRoutes.post("/", async (c) => {
  const body = await readBody(c, setupSchema);
  checkToken(c, body.token);
  if (await findOwner(c)) fail("forbidden", "O Rachaí já foi instalado.");
  const phone = normalizePhone(body.phone);
  if (!phone) fail("invalid", "Celular inválido.", { field: "phone" });

  const pw = await hashPassword(body.password, itersFromEnv(c.env));
  const t = now();
  const id = newId();
  await c.var.db.insert(users).values({
    id,
    phone,
    name: body.name,
    passwordHash: pw.hash,
    passwordSalt: pw.salt,
    passwordIters: pw.iters,
    registrationStatus: "confirmed",
    isOwner: true,
    createdAt: t,
    updatedAt: t,
  });
  await createSession(c, id);
  const created = (await c.var.db.select().from(users).where(eq(users.id, id)))[0]!;
  return c.json({ user: toMe(created) });
});

/** Saída de emergência: o dono esqueceu a senha. Exige o mesmo código da instalação. */
setupRoutes.post("/recover", async (c) => {
  const body = await readBody(c, setupSchema.pick({ token: true, password: true }));
  checkToken(c, body.token);
  const owner = await findOwner(c);
  if (!owner) fail("not_found", "O Rachaí ainda não foi instalado.");
  const pw = await hashPassword(body.password, itersFromEnv(c.env));
  await c.var.db
    .update(users)
    .set({
      passwordHash: pw.hash,
      passwordSalt: pw.salt,
      passwordIters: pw.iters,
      failedLogins: 0,
      lockedUntil: null,
      updatedAt: now(),
    })
    .where(eq(users.id, owner.id));
  await destroyUserSessions(c, owner.id);
  await createSession(c, owner.id);
  return c.json({ user: toMe(owner) });
});
