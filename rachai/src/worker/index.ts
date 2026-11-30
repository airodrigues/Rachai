import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { sameOriginWrites } from "./auth/middleware";
import { getDb } from "./db/client";
import { HttpError, type AppEnv } from "./lib/http";
import { authRoutes } from "./routes/auth";
import { balanceRoutes } from "./routes/balances";
import { collabRoutes } from "./routes/collab";
import { expenseRoutes, paymentRoutes } from "./routes/expenses";
import { groupRoutes } from "./routes/groups";
import { inviteRoutes } from "./routes/invites";
import { meRoutes } from "./routes/me";
import { peopleRoutes } from "./routes/people";
import { setupRoutes } from "./routes/setup";

const api = new Hono<AppEnv>();

api.use(async (c, next) => {
  c.set("db", getDb(c.env));
  await next();
  // respostas da API nunca ficam em cache de navegador nem de service worker
  c.header("cache-control", "no-store");
});
api.use(sameOriginWrites);

api.get("/health", async (c) => {
  await c.var.db.run(sql`select 1`);
  return c.json({ ok: true, db: true });
});

api.route("/setup", setupRoutes);
api.route("/auth", authRoutes);
api.route("/me", meRoutes);
api.route("/people", peopleRoutes);
api.route("/invites", inviteRoutes);
api.route("/groups", groupRoutes);
api.route("/expenses", expenseRoutes);
api.route("/payments", paymentRoutes);
api.route("/", balanceRoutes);
api.route("/", collabRoutes);

const app = new Hono<AppEnv>();

app.notFound((c) => c.json({ error: "not_found", message: "Rota não encontrada." }, 404));

app.onError((err, c) => {
  if (err instanceof HttpError) {
    return c.json({ error: err.code, message: err.message, ...err.extra }, err.status);
  }
  console.error(err);
  return c.json({ error: "internal", message: "Algo deu errado. Tente de novo." }, 500);
});

app.route("/api", api);

export default app;
