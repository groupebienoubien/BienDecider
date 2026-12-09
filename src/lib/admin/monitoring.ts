import type { PrismaClient } from "@prisma/client";
import type { AdminEnvironment } from "./access.ts";

export const retentionDays = 30;
const hour = 60 * 60 * 1000;
const day = 24 * hour;

export type UsageRow = {
  createdAt: Date;
  turnId: string;
  userId: string | null;
  guestId: string | null;
  projectId: string | null;
  engine: string;
  model: string | null;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  callStatus: string;
  turnStatus: string;
};

export type Pricing = ReadonlyMap<string, { input: number; output: number }>;

// LLM_PRICING_EUR_PER_MTOK="claude-sonnet-5-5=3/15,autre-modele=1/5" (euros per million tokens).
export function parsePricing(value: string | undefined): Pricing {
  const pricing = new Map<string, { input: number; output: number }>();
  for (const entry of value?.split(",") ?? []) {
    const match = /^\s*([^=\s]+)\s*=\s*([\d.]+)\s*\/\s*([\d.]+)\s*$/.exec(entry);
    if (match) pricing.set(match[1], { input: Number(match[2]), output: Number(match[3]) });
  }
  return pricing;
}

// Provider model names may carry a date suffix: the longest configured prefix wins.
export function costOf(row: Pick<UsageRow, "model" | "inputTokens" | "outputTokens">, pricing: Pricing) {
  if (!row.inputTokens && !row.outputTokens) return 0;
  const key = row.model && [...pricing.keys()].filter((name) => row.model?.startsWith(name))
    .sort((a, b) => b.length - a.length)[0];
  const price = key ? pricing.get(key) : undefined;
  return price ? (row.inputTokens * price.input + row.outputTokens * price.output) / 1_000_000 : null;
}

export function percentile(values: readonly number[], p: number) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

const dayFormat = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
export const dayOf = (date: Date) => dayFormat.format(date);

export function ownerKey(row: Pick<UsageRow, "userId" | "guestId">) {
  return row.userId ? `user:${row.userId}` : row.guestId ? `guest:${row.guestId}` : "deleted";
}

type Totals = { calls: number; turns: number; inputTokens: number; outputTokens: number; cost: number | null };

function emptyTotals(): Totals & { turnIds: Set<string> } {
  return { calls: 0, turns: 0, inputTokens: 0, outputTokens: 0, cost: 0, turnIds: new Set() };
}

function add(totals: ReturnType<typeof emptyTotals>, row: UsageRow, cost: number | null) {
  if (row.callStatus !== "none") totals.calls += 1;
  totals.turnIds.add(row.turnId);
  totals.turns = totals.turnIds.size;
  totals.inputTokens += row.inputTokens;
  totals.outputTokens += row.outputTokens;
  totals.cost = totals.cost === null || cost === null ? null : totals.cost + cost;
}

function grouped(rows: readonly UsageRow[], pricing: Pricing, key: (row: UsageRow) => string) {
  const groups = new Map<string, ReturnType<typeof emptyTotals>>();
  for (const row of rows) {
    const name = key(row);
    const totals = groups.get(name) ?? emptyTotals();
    add(totals, row, costOf(row, pricing));
    groups.set(name, totals);
  }
  return [...groups].map(([name, { calls, turns, inputTokens, outputTokens, cost }]) =>
    ({ key: name, calls, turns, inputTokens, outputTokens, cost }));
}

export function summarizeCalls(rows: readonly UsageRow[], pricing: Pricing) {
  const [total = { key: "total", calls: 0, turns: 0, inputTokens: 0, outputTokens: 0, cost: 0 }] = grouped(rows, pricing, () => "total");
  const byTokens = (a: Totals, b: Totals) => b.inputTokens + b.outputTokens - (a.inputTokens + a.outputTokens);
  const turns = new Map<string, UsageRow[]>();
  for (const row of rows) turns.set(row.turnId, [...turns.get(row.turnId) ?? [], row]);
  const llmTurns = [...turns.values()].filter((calls) => calls[0].engine === "llm");
  const errors: Record<string, number> = {};
  for (const calls of turns.values()) {
    if (calls[0].turnStatus !== "processed") errors[calls[0].turnStatus] = (errors[calls[0].turnStatus] ?? 0) + 1;
  }
  const callErrors: Record<string, number> = {};
  for (const row of rows) {
    if (row.callStatus !== "ok" && row.callStatus !== "none") callErrors[row.callStatus] = (callErrors[row.callStatus] ?? 0) + 1;
  }
  const latencies = llmTurns.map((calls) => calls.reduce((sum, call) => sum + call.latencyMs, 0));
  return {
    total,
    byDay: grouped(rows, pricing, (row) => dayOf(row.createdAt)).sort((a, b) => b.key.localeCompare(a.key)),
    byOwner: grouped(rows, pricing, ownerKey).sort(byTokens),
    byProject: grouped(rows, pricing, (row) => row.projectId ?? "").sort(byTokens),
    health: {
      turns: turns.size,
      llmTurns: llmTurns.length,
      rulesTurns: turns.size - llmTurns.length,
      failedTurns: Object.values(errors).reduce((sum, count) => sum + count, 0),
      retriedTurns: llmTurns.filter((calls) => calls.filter((call) => call.callStatus !== "none").length > 1).length,
      turnErrors: errors,
      callErrors,
      latencyP50: percentile(latencies, 50),
      latencyP95: percentile(latencies, 95),
    },
  };
}

export function summarizeLogins(
  logins: readonly { createdAt: Date; userId: string | null }[], failures: readonly { createdAt: Date }[],
) {
  const days = new Map<string, { logins: number; users: Set<string>; failures: number }>();
  const entry = (date: Date) => {
    const key = dayOf(date);
    const value = days.get(key) ?? { logins: 0, users: new Set<string>(), failures: 0 };
    days.set(key, value);
    return value;
  };
  for (const login of logins) {
    const value = entry(login.createdAt);
    value.logins += 1;
    if (login.userId) value.users.add(login.userId);
  }
  for (const failure of failures) entry(failure.createdAt).failures += 1;
  return [...days].map(([key, value]) => ({ day: key, logins: value.logins, users: value.users.size, failures: value.failures }))
    .sort((a, b) => b.day.localeCompare(a.day));
}

export async function purgeMonitoring(db: PrismaClient, now = new Date()) {
  const before = new Date(now.getTime() - retentionDays * day);
  const [events, calls] = await db.$transaction([
    db.monitoringEvent.deleteMany({ where: { createdAt: { lt: before } } }),
    db.llmCall.deleteMany({ where: { createdAt: { lt: before } } }),
  ]);
  await db.monitoringEvent.create({ data: { type: "purge_run", createdAt: now } });
  return { monitoringEvents: events.count, llmCalls: calls.count };
}

export type MonitoringFilters = { days: 1 | 7 | 30; userId?: string; projectId?: string };

export async function loadMonitoring(db: PrismaClient, filters: MonitoringFilters, env: AdminEnvironment = process.env, now = new Date()) {
  const since = new Date(now.getTime() - filters.days * day);
  const pricing = parsePricing(env.LLM_PRICING_EUR_PER_MTOK);
  const alert = Number(env.LLM_DAILY_COST_ALERT_EUR) || null;
  const callWhere = {
    createdAt: { gte: since },
    ...(filters.userId ? { userId: filters.userId } : {}),
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
  };
  const loginWhere = { type: "login_success" as const, createdAt: { gte: since }, ...(filters.userId ? { userId: filters.userId } : {}) };
  const [
    rows, logins, failures, resets, users, activity, newUsers, newProjects, maturity, publications, published,
    interests, accepted, selected, blocked, pendingDossiers, uploads, stuckUploads, lastPurge,
  ] = await Promise.all([
    db.llmCall.findMany({ where: callWhere, orderBy: { createdAt: "desc" }, take: 20_000 }),
    db.monitoringEvent.findMany({ where: loginWhere, orderBy: { createdAt: "desc" }, take: 5_000, select: { createdAt: true, userId: true, device: true } }),
    db.monitoringEvent.findMany({ where: { type: "login_failure", createdAt: { gte: since } }, select: { createdAt: true } }),
    db.monitoringEvent.count({ where: { type: "password_reset_requested", createdAt: { gte: since } } }),
    db.user.findMany({ orderBy: { createdAt: "desc" }, take: 500, select: { id: true, name: true, email: true, role: true, createdAt: true } }),
    db.userSession.groupBy({ by: ["userId"], _max: { lastUsedAt: true } }),
    db.user.groupBy({ by: ["role"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
    db.project.count({ where: { createdAt: { gte: since } } }),
    db.project.groupBy({ by: ["maturity"], _count: { _all: true } }),
    db.publication.count({ where: { firstPublishedAt: { gte: since } } }),
    db.publication.count({ where: { status: "published" } }),
    db.interest.count({ where: { createdAt: { gte: since } } }),
    db.interest.count({ where: { status: "accepted", decidedAt: { gte: since } } }),
    db.interest.count({ where: { selected: true } }),
    db.authThrottle.count({ where: { blockedUntil: { gt: now } } }),
    db.developerDossier.findMany({ where: { state: "pending" }, orderBy: { submittedAt: "asc" }, select: { submittedAt: true } }),
    db.attachment.aggregate({ where: { createdAt: { gte: since } }, _count: { _all: true }, _sum: { size: true } }),
    db.attachment.count({ where: { status: "uploading", createdAt: { lt: new Date(now.getTime() - hour) } } }),
    db.monitoringEvent.findFirst({ where: { type: "purge_run" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  const projectIds = [...new Set(rows.flatMap((row) => row.projectId ? [row.projectId] : []))];
  const projects = await db.project.findMany({ where: { id: { in: projectIds } }, select: { id: true, title: true } });
  const usage = summarizeCalls(rows, pricing);
  const lastActivity = new Map(activity.map((entry) => [entry.userId, entry._max.lastUsedAt]));
  return {
    since, pricingConfigured: pricing.size > 0, alert,
    usage, recentCalls: rows.slice(0, 100),
    alertDays: alert ? usage.byDay.filter((entry) => entry.cost !== null && entry.cost > alert).map((entry) => entry.key) : [],
    users: users.map((user) => ({ ...user, lastActivity: lastActivity.get(user.id) ?? null })),
    projects: new Map(projects.map((project) => [project.id, project.title])),
    logins: { recent: logins.slice(0, 100), byDay: summarizeLogins(logins, failures) },
    security: { failures: failures.length, blocked, resets },
    activity: {
      newUsers: Object.fromEntries(newUsers.map((entry) => [entry.role, entry._count._all])),
      newProjects, maturity: Object.fromEntries(maturity.map((entry) => [entry.maturity, entry._count._all])),
      publications, published, interests, accepted, selected,
    },
    dossiers: { pending: pendingDossiers.length, oldest: pendingDossiers[0]?.submittedAt ?? null },
    attachments: { count: uploads._count._all, bytes: uploads._sum.size ?? 0, stuck: stuckUploads },
    operations: {
      lastPurge: lastPurge?.createdAt ?? null,
      environment: env.VERCEL_ENV ?? "local",
      commit: env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      engine: env.COMPANION_ENGINE === "llm" ? "llm" : "rules",
      model: env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-5-5",
    },
  };
}
