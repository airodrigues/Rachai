import { eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { changePasswordSchema, updateMeSchema } from "../../shared/schemas";
import { requireUser } from "../auth/middleware";
import { hashPassword, itersFromEnv, verifyPassword } from "../auth/password";
import { destroyUserSessions } from "../auth/session";
import { users } from "../db/schema";
import { fail, readBody, type AppEnv } from "../lib/http";
import { now } from "../lib/ids";
import { toMe } from "../lib/people";

export const meRoutes = new Hono<AppEnv>();
meRoutes.use(requireUser);

meRoutes.get("/", (c) => c.json({ user: toMe(c.var.user) }));

meRoutes.patch("/", async (c) => {
  const body = await readBody(c, updateMeSchema);
  const updated = await c.var.db
    .update(users)
    .set({
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.defaultCurrency !== undefined ? { defaultCurrency: body.defaultCurrency } : {}),
      updatedAt: now(),
      version: sql`${users.version} + 1`,
    })
    .where(eq(users.id, c.var.user.id))
    .returning();
  return c.json({ user: toMe(updated[0]!) });
});

meRoutes.post("/password", async (c) => {
  const body = await readBody(c, changePasswordSchema);
  const u = c.var.user;
  // Quem ainda não tem senha (entrou pelo link) cria a primeira sem informar a atual.
  if (u.passwordHash && u.passwordSalt && u.passwordIters) {
    const ok =
      body.current !== undefined &&
      (await verifyPassword(body.current, { hash: u.passwordHash, salt: u.passwordSalt, iters: u.passwordIters }));
    if (!ok) fail("forbidden", "A senha atual não confere.");
  }
  const pw = await hashPassword(body.next, itersFromEnv(c.env));
  await c.var.db
    .update(users)
    .set({ passwordHash: pw.hash, passwordSalt: pw.salt, passwordIters: pw.iters, updatedAt: now() })
    .where(eq(users.id, u.id));
  await destroyUserSessions(c, u.id, c.var.sessionId);
  return c.json({ ok: true });
});
