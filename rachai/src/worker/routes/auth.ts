import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { normalizePhone } from "../../shared/phone";
import { loginSchema } from "../../shared/schemas";
import { hashPassword, itersFromEnv, verifyPassword } from "../auth/password";
import { createSession, destroySession, readSession } from "../auth/session";
import { pushSubscriptions, users } from "../db/schema";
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
    // Gasta o mesmo que uma verificação real, para o tempo de resposta não revelar se o número existe.
    await hashPassword(body.password, itersFromEnv(c.env));
    fail("unauthorized", BAD_CREDENTIALS);
  }

  // A tentativa é contada antes de conferir a senha, numa única instrução: assim, várias
  // tentativas em paralelo não leem todas o contador zerado nem desfazem o bloqueio umas
  // das outras. Bloqueio vencido zera a contagem; a quinta tentativa seguida já bloqueia.
  const t = now();
  const reserved = await c.env.DB.prepare(
    `UPDATE users SET
       failed_logins = CASE WHEN locked_until IS NOT NULL AND locked_until <= ?1 THEN 1 ELSE failed_logins + 1 END,
       locked_until = CASE
         WHEN (CASE WHEN locked_until IS NOT NULL AND locked_until <= ?1 THEN 1 ELSE failed_logins + 1 END) >= ?2 THEN ?3
         ELSE NULL END
     WHERE id = ?4 AND (locked_until IS NULL OR locked_until <= ?1)
     RETURNING failed_logins`,
  )
    .bind(t, MAX_FAILURES, t + LOCK_MS, user.id)
    .first<{ failed_logins: number }>();
  if (!reserved) {
    fail("locked", "Muitas tentativas. Tente de novo em alguns minutos.", {
      retryAfterSeconds: Math.max(1, Math.ceil(((user.lockedUntil ?? t + LOCK_MS) - t) / 1000)),
    });
  }

  const ok = await verifyPassword(body.password, {
    hash: user.passwordHash,
    salt: user.passwordSalt,
    iters: user.passwordIters,
  });
  if (!ok) fail("unauthorized", BAD_CREDENTIALS);

  // Se o custo configurado mudou desde que esta senha foi gravada (por exemplo, ao passar para
  // o plano pago e subir PBKDF2_ITERS), este é o único momento em que dá para regravar: a senha
  // em texto só existe aqui, durante o login.
  const wanted = itersFromEnv(c.env);
  const rehash = user.passwordIters !== wanted ? await hashPassword(body.password, wanted) : null;
  await c.var.db
    .update(users)
    .set({
      failedLogins: 0,
      lockedUntil: null,
      ...(rehash ? { passwordHash: rehash.hash, passwordSalt: rehash.salt, passwordIters: rehash.iters } : {}),
    })
    .where(eq(users.id, user.id));
  await createSession(c, user.id);
  return c.json({ user: toMe(user) });
});

authRoutes.post("/logout", async (c) => {
  const session = await readSession(c);
  if (session) {
    // o aparelho de quem saiu para de receber notificação da conta
    await c.var.db.delete(pushSubscriptions).where(eq(pushSubscriptions.sessionId, session.sessionId));
    await destroySession(c, session.sessionId);
  }
  return c.json({ ok: true });
});
