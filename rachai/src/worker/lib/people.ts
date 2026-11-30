import { and, eq, or } from "drizzle-orm";
import type { Me, Person } from "../../shared/schemas";
import type { Db } from "../db/client";
import { friendships, type UserRow } from "../db/schema";
import { newId, now } from "./ids";

/** O que os outros podem ver de uma pessoa. Nunca inclui nada de senha. */
export function toPerson(u: UserRow): Person {
  return { id: u.id, name: u.name, phone: u.phone, registrationStatus: u.registrationStatus };
}

export function toMe(u: UserRow): Me {
  return { ...toPerson(u), isOwner: u.isOwner, hasPassword: !!u.passwordHash, defaultCurrency: u.defaultCurrency };
}

/** A amizade é guardada uma vez só, com o par em ordem. */
export function orderedPair(a: string, b: string): { userA: string; userB: string } {
  return a < b ? { userA: a, userB: b } : { userA: b, userB: a };
}

export async function areFriends(db: Db, a: string, b: string): Promise<boolean> {
  const pair = orderedPair(a, b);
  const rows = await db
    .select({ id: friendships.id })
    .from(friendships)
    .where(and(eq(friendships.userA, pair.userA), eq(friendships.userB, pair.userB)))
    .limit(1);
  return rows.length > 0;
}

/** Cria a amizade se ainda não existir. */
export async function ensureFriendship(db: Db, a: string, b: string): Promise<void> {
  if (a === b) return;
  await db
    .insert(friendships)
    .values({ id: newId(), ...orderedPair(a, b), createdAt: now() })
    .onConflictDoNothing();
}

export const friendOf = (userId: string) => or(eq(friendships.userA, userId), eq(friendships.userB, userId));
