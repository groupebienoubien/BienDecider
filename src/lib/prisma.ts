import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getDatabaseUrl } from "@/lib/database-url";

const globalForPrisma: typeof globalThis & { prisma?: PrismaClient } = globalThis;
let client: PrismaClient | undefined;

// PostgreSQL en dev comme en prod (cf. docs/archives/architecture-technique.md) —
// DATABASE_URL pointe vers Vercel Postgres en prod, vers une base locale/
// distante au choix en dev.
// Pool volontairement petit : en serverless chaque instance ouvre son propre
// pool, et la valeur par défaut de pg (10) sature vite la limite du rôle.
export function getPrisma() {
  client ??= globalForPrisma.prisma ?? new PrismaClient({
    adapter: new PrismaPg({
      connectionString: getDatabaseUrl(),
      max: Number(process.env.DATABASE_POOL_MAX) || 5,
      idleTimeoutMillis: 5_000,
    }),
  });
  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = client;
  return client;
}
