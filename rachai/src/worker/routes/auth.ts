import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { normalizePhone } from "../../shared/phone";
import { loginSchema } from "../../shared/schemas";
import { hashPassword, verifyPassword } from "../auth/password";
import { createSession, destroySession, readSession } from "../auth/session";
import { users } from "../db/schema";
import { fail, readBody, type AppEnv } from "../lib/http";
import { now } from "../lib/ids";
import { toMe } from "../lib/people";

const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const BAD_CREDENTIALS = "Celular ou senha incorretos.";

export const authRoutes = new Hono<AppEnv>();

authRoutes.post("/login", async (c) => {
  const body = await readBody(c, loginSchema);
  const phone = normalizePhone(body.phone);
  const user = phone ? (await c.var.db.select().from(users).where(eq(users.phone, phone)).limit(1))[0] : undefined;

  if (!user || !user.passwordHash || !user.passwordSalt || !user.passwordIters) {
    // Gasta o mesmo tempo de uma verificação real, para a resposta não revelar se o número existe.
    await hashPassword(body.password, 1000);
    fail("unauthorized", BAD_CREDENTIALS);
  }

  const t = now();
  if (user.lockedUntil && user.lockedUntil > t) {
    fail("locked", "Muitas tentativas. Tente de novo em alguns minutos.", {
      retryAfterSeconds: Math.ceil((user.lockedUntil - t) / 1000),
    });
  }

  const ok = await verifyPassword(body.password, {
    hash: user.passwordHash,
    salt: user.passwordSalt,
    iters: user.passwordIters,
  });

  if (!ok) {
    const failures = user.failedLogins + 1;
    const locked = failures >= MAX_FAILURES;
    await c.var.db
      .update(users)
      .set({ failedLogins: locked ? 0 : failures, lockedUntil: locked ? t + LOCK_MS : null })
      .where(eq(users.id, user.id));
    fail("unauthorized", BAD_CREDENTIALS);
  }

  if (user.failedLogins !== 0 || user.lockedUntil !== null) {
    await c.var.db.update(users).set({ failedLogins: 0, lockedUntil: null }).where(eq(users.id, user.id));
  }
  await createSession(c, user.id);
  return c.json({ user: toMe(user) });
});

authRoutes.post("/logout", async (c) => {
  const session = await readSession(c);
  if (session) await destroySession(c, session.sessionId);
  return c.json({ ok: true });
});
