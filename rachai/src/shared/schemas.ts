import { z } from "zod";

/** Regras de entrada compartilhadas entre a API (validação) e o app (tipos e formulários). */

export const PASSWORD_MIN = 6;

export const nameSchema = z
  .string()
  .transform((s) => s.trim().replace(/\s+/g, " "))
  .pipe(z.string().min(1).max(60));

export const passwordSchema = z.string().min(PASSWORD_MIN).max(200);

export const currencyCodeSchema = z.string().regex(/^[A-Z]{3}$/);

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
