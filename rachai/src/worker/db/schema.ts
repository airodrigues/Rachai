import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/** Colunas comuns a tudo que é editável: datas em ms e versão para edição concorrente. */
const tracked = {
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  version: integer("version").notNull().default(1),
};

export const REGISTRATION_STATUSES = ["confirmed", "invited", "dummy"] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    /** E.164. Nulo para quem só tem nome (placeholder sem número, convidado da divisão ao vivo). */
    phone: text("phone"),
    name: text("name").notNull(),
    passwordHash: text("password_hash"),
    passwordSalt: text("password_salt"),
    passwordIters: integer("password_iters"),
    registrationStatus: text("registration_status", { enum: REGISTRATION_STATUSES }).notNull().default("dummy"),
    isOwner: integer("is_owner", { mode: "boolean" }).notNull().default(false),
    defaultCurrency: text("default_currency").notNull().default("BRL"),
    avatarKey: text("avatar_key"),
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: integer("locked_until"),
    /** Quem adicionou esta pessoa; pode reenviar o link de redefinição de senha dela. */
    createdBy: text("created_by"),
    ...tracked,
  },
  (t) => [uniqueIndex("users_phone_unique").on(t.phone)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    /** SHA-256 do token; o token em si só existe no cookie. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const INVITE_KINDS = ["invite", "reset"] as const;
export type InviteKind = (typeof INVITE_KINDS)[number];

export const invites = sqliteTable(
  "invites",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull(),
    /** Pessoa que vai definir a senha por este link. */
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    kind: text("kind", { enum: INVITE_KINDS }).notNull(),
    expiresAt: integer("expires_at").notNull(),
    usedAt: integer("used_at"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [uniqueIndex("invites_token_unique").on(t.tokenHash), index("invites_user_idx").on(t.userId)],
);

export const friendships = sqliteTable(
  "friendships",
  {
    id: text("id").primaryKey(),
    /** Par sempre ordenado (user_a < user_b) para a amizade existir uma única vez. */
    userA: text("user_a")
      .notNull()
      .references(() => users.id),
    userB: text("user_b")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("friendships_pair_unique").on(t.userA, t.userB),
    index("friendships_b_idx").on(t.userB),
    check("friendships_ordered", sql`${t.userA} < ${t.userB}`),
  ],
);

export type UserRow = typeof users.$inferSelect;
