import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";

const hour = 60 * 60 * 1000;
const lifetime = 30 * 24 * hour;

export const accountSessionCookie = "bienaider_session";

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", expires,
  } as const;
}

export function digestAccountSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function newAccountSecret(): string {
  return randomBytes(32).toString("base64url");
}

export async function createSession(db: Prisma.TransactionClient, userId: string, now: Date) {
  const secret = newAccountSecret();
  const expiresAt = new Date(now.getTime() + lifetime);
  const { id } = await db.userSession.create({
    data: { userId, secretHash: digestAccountSecret(secret), createdAt: now, lastUsedAt: now, expiresAt },
    select: { id: true },
  });
  return { id, secret, expiresAt };
}

export function readSession(db: Prisma.TransactionClient, secret: string, now: Date) {
  return db.userSession.findUnique({
    where: { secretHash: digestAccountSecret(secret), revokedAt: null, expiresAt: { gt: now } },
    select: {
      id: true, userId: true, expiresAt: true, lastUsedAt: true,
      user: { select: {
        id: true, name: true, email: true, role: true, headline: true, skills: true, notifyByEmail: true,
        location: true, experience: true, availability: true, approach: true,
      } },
    },
  });
}

// Only renew from a response that can also update the browser cookie.
export async function renewSession(db: Prisma.TransactionClient, secret: string, now: Date) {
  const expiresAt = new Date(now.getTime() + lifetime);
  const { count } = await db.userSession.updateMany({
    where: {
      secretHash: digestAccountSecret(secret), revokedAt: null, expiresAt: { gt: now },
      lastUsedAt: { lte: new Date(now.getTime() - hour) },
    },
    data: { lastUsedAt: now, expiresAt },
  });
  return count === 1 ? expiresAt : null;
}

export async function revokeSession(db: Prisma.TransactionClient, secret: string, now: Date) {
  await db.userSession.updateMany({
    where: { secretHash: digestAccountSecret(secret), revokedAt: null },
    data: { revokedAt: now },
  });
}

export async function revokeUserSessions(db: Prisma.TransactionClient, userId: string, now: Date, keepId?: string) {
  await db.userSession.updateMany({
    where: { userId, revokedAt: null, ...(keepId === undefined ? {} : { id: { not: keepId } }) },
    data: { revokedAt: now },
  });
}
