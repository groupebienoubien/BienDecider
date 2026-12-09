import type { Prisma } from "@prisma/client";
import { digestAccountSecret } from "./session.ts";

const windowMs = 15 * 60 * 1000;
const limit = 5;

export function lockLoginKey(db: Prisma.TransactionClient, email: string) {
  const key = Buffer.from(digestAccountSecret(email), "hex").readBigInt64BE();
  return db.$executeRaw`SELECT pg_advisory_xact_lock(${key}::bigint)`;
}

export async function blockedUntil(db: Prisma.TransactionClient, email: string, now: Date) {
  const row = await db.authThrottle.findUnique({ where: { keyHash: digestAccountSecret(email) } });
  return row?.blockedUntil && row.blockedUntil > now ? row.blockedUntil : null;
}

// The caller holds lockLoginKey for the whole login transaction.
export async function recordLoginFailure(db: Prisma.TransactionClient, email: string, now: Date) {
  const keyHash = digestAccountSecret(email);
  const row = await db.authThrottle.findUnique({ where: { keyHash } });
  if (row?.blockedUntil && row.blockedUntil > now) return row.blockedUntil;

  const sameWindow = row && now.getTime() - row.windowStart.getTime() < windowMs;
  const failures = sameWindow ? row.failures + 1 : 1;
  const data = {
    failures,
    windowStart: sameWindow ? row.windowStart : now,
    blockedUntil: failures >= limit ? new Date(now.getTime() + windowMs) : null,
  };
  await db.authThrottle.upsert({ where: { keyHash }, create: { keyHash, ...data }, update: data });
  return data.blockedUntil;
}

export async function resetLoginFailures(db: Prisma.TransactionClient, email: string) {
  await db.authThrottle.deleteMany({ where: { keyHash: digestAccountSecret(email) } });
}
