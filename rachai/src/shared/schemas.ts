import { z } from "zod";
import type { Debt } from "./balances";
import { isCategory } from "./categories";
import { currencyOf, MAX_MINOR } from "./money";
import type { SplitInput } from "./split";

/** Regras de entrada compartilhadas entre a API (validação) e o app (tipos e formulários). */

export const PASSWORD_MIN = 6;

export const nameSchema = z
  .string()
  .transform((s) => s.trim().replace(/\s+/g, " "))
  .pipe(z.string().min(1).max(60));

export const passwordSchema = z.string().min(PASSWORD_MIN).max(200);

export const currencyCodeSchema = z.string().refine((c) => currencyOf(c) !== undefined);

export const setupSchema = z.object({
  token: z.string().min(1),
  name: nameSchema,
  phone: z.string(),
  password: passwordSchema,
});

export const loginSchema = z.object({
  phone: z.string(),
  password: z.string().min(1).max(200),
});

export const updateMeSchema = z
  .object({
    name: nameSchema.optional(),
    defaultCurrency: currencyCodeSchema.optional(),
  })
  .refine((v) => v.name !== undefined || v.defaultCurrency !== undefined);

export const changePasswordSchema = z.object({
  current: z.string().min(1).max(200),
  next: passwordSchema,
});

export const addPersonSchema = z.object({
  name: nameSchema,
  phone: z.string().optional().nullable(),
});

export const acceptInviteSchema = z.object({
  password: passwordSchema,
  name: nameSchema.optional(),
});

export type RegistrationStatus = "confirmed" | "invited" | "dummy";
export type InviteKind = "invite" | "reset";

/** Como uma pessoa aparece para as outras. */
export type Person = {
  id: string;
  name: string;
  phone: string | null;
  registrationStatus: RegistrationStatus;
};

/** A própria conta de quem está logado. */
export type Me = Person & {
  isOwner: boolean;
  defaultCurrency: string;
};

export type InviteInfo = {
  name: string;
  phoneMasked: string;
  kind: InviteKind;
  inviterName: string;
};

export type InviteLink = {
  url: string;
  whatsappUrl: string;
  kind: InviteKind;
};

export type ApiErrorCode =
  | "unauthorized"
  | "invalid"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "gone"
  | "locked"
  | "internal";

/* ---------- Grupos, despesas e saldos ---------- */

export const GROUP_TYPES = ["home", "trip", "couple", "friends", "event", "other"] as const;
export type GroupType = (typeof GROUP_TYPES)[number];

const idSchema = z.string().min(1).max(64);
const amountSchema = z.number().int().min(0).max(MAX_MINOR);
const amountMapSchema = z.record(idSchema, amountSchema);

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => {
    const t = Date.parse(`${d}T00:00:00Z`);
    return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
  });

export const splitInputSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("equal"), userIds: z.array(idSchema).min(1).max(200) }),
  z.object({ type: z.literal("exact"), amounts: amountMapSchema }),
  z.object({ type: z.literal("percent"), percents: amountMapSchema }),
  z.object({ type: z.literal("shares"), shares: amountMapSchema }),
  z.object({ type: z.literal("adjustment"), adjustments: amountMapSchema }),
]);

export const createGroupSchema = z.object({
  name: nameSchema,
  groupType: z.enum(GROUP_TYPES).default("other"),
  memberIds: z.array(idSchema).max(200).default([]),
});

export const updateGroupSchema = z.object({
  name: nameSchema.optional(),
  groupType: z.enum(GROUP_TYPES).optional(),
  simplifyByDefault: z.boolean().optional(),
  version: z.number().int(),
});

export const addMemberSchema = z.object({ personId: idSchema });

export const expenseInputSchema = z.object({
  guid: z.string().min(8).max(64),
  groupId: idSchema.nullable().optional(),
  description: z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, " "))
    .pipe(z.string().min(1).max(120)),
  costMinor: z.number().int().positive().max(MAX_MINOR),
  currencyCode: currencyCodeSchema,
  date: dateSchema,
  categoryId: z.string().refine(isCategory).optional(),
  notes: z.string().max(2000).nullable().optional(),
  /** Quanto cada pessoa pagou; soma tem de dar o custo. */
  paid: amountMapSchema,
  split: splitInputSchema,
  /** Só na edição: a versão em que a pessoa se baseou. */
  version: z.number().int().optional(),
});
export type ExpenseInput = z.input<typeof expenseInputSchema>;

export const paymentInputSchema = z.object({
  guid: z.string().min(8).max(64),
  groupId: idSchema.nullable().optional(),
  fromUserId: idSchema,
  toUserId: idSchema,
  amountMinor: z.number().int().positive().max(MAX_MINOR),
  currencyCode: currencyCodeSchema,
  date: dateSchema,
  notes: z.string().max(2000).nullable().optional(),
});
export type PaymentInput = z.input<typeof paymentInputSchema>;

/** Valor numa moeda. Em saldo, positivo quer dizer "a receber". */
export type Money = { currency: string; amountMinor: number };

export type ShareDto = { userId: string; paidMinor: number; owedMinor: number };

export type ExpenseDto = {
  id: string;
  guid: string;
  groupId: string | null;
  description: string;
  costMinor: number;
  currencyCode: string;
  date: string;
  categoryId: string;
  notes: string | null;
  isPayment: boolean;
  splitType: string;
  split: SplitInput | null;
  shares: ShareDto[];
  createdBy: string;
  updatedBy: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  version: number;
};

export type ExpenseList = { expenses: ExpenseDto[]; people: Person[] };

export type GroupSummary = {
  id: string;
  name: string;
  groupType: GroupType;
  memberCount: number;
  /** Líquido de quem está logado neste grupo, por moeda. */
  myBalances: Money[];
  deletedAt: number | null;
  version: number;
};

export type DebtDto = Debt & { currency: string };

export type GroupDetail = GroupSummary & {
  simplifyByDefault: boolean;
  members: (Person & { balances: Money[] })[];
  /** Quem deve a quem dentro do grupo. */
  debts: DebtDto[];
};

export type FriendBalance = { person: Person; balances: Money[] };

export type BalancesOverview = { friends: FriendBalance[]; totals: Money[] };

export type FriendDetail = {
  person: Person;
  balances: Money[];
  /** O saldo aberto por contexto: fora de grupo (`groupId` nulo) e cada grupo em comum. */
  contexts: { groupId: string | null; groupName: string | null; balances: Money[] }[];
};
