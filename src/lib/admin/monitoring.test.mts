import assert from "node:assert/strict";
import { test } from "node:test";
import { deviceFrom, isAdminEmail } from "./access.ts";
import { costOf, parsePricing, summarizeCalls, summarizeLogins, type UsageRow } from "./monitoring.ts";
import { guestIdOf, usageRows } from "./usage.ts";

test("grants admin access only to listed e-mails, case-insensitively, and describes devices coarsely", () => {
  const env = { ADMIN_EMAILS: " Remi@Example.org ,other@example.org" };
  assert.equal(isAdminEmail("remi@example.org", env), true);
  assert.equal(isAdminEmail("intrus@example.org", env), false);
  assert.equal(isAdminEmail("remi@example.org", {}), false);
  assert.equal(isAdminEmail("", { ADMIN_EMAILS: "" }), false);
  assert.equal(deviceFrom("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) AppleWebKit/605 Version/18.0 Mobile/15E Safari/604.1"), "Mobile · Safari");
  assert.equal(deviceFrom("Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537 Chrome/140.0 Safari/537 Edg/140.0"), "Ordinateur · Edge");
});

test("records a turn without provider call once, and keeps guests unidentifiable", () => {
  const context = { projectId: "p", channel: "web" as const, engine: "rules" as const, userId: null, guestId: guestIdOf("session") };
  const [row, ...rest] = usageRows({ context, calls: [] }, "processed", "turn");
  assert.equal(rest.length, 0);
  assert.equal(row.callStatus, "none");
  assert.equal(row.inputTokens, 0);
  assert.match(row.guestId ?? "", /^[0-9a-f]{8}$/);
  assert.notEqual(row.guestId, "session");
  assert.deepEqual(usageRows({ calls: [] }, "processed"), []);
});

const at = new Date("2026-12-09T10:00:00Z");
function call(turnId: string, overrides: Partial<UsageRow> = {}): UsageRow {
  return {
    createdAt: at, turnId, userId: "u1", guestId: null, projectId: "p1", engine: "llm", model: "claude-sonnet-5-5-20261201",
    inputTokens: 1000, outputTokens: 100, latencyMs: 2000, callStatus: "ok", turnStatus: "processed", ...overrides,
  };
}

test("totals by day, owner and project match the detailed calls, with retries and failures", () => {
  const pricing = parsePricing("claude-sonnet-5=1/1, claude-sonnet-5-5=3/15");
  const rows = [
    call("t1"), call("t1", { callStatus: "invalid_output" }),
    call("t2", { userId: null, guestId: "abcd1234", projectId: "p2", createdAt: new Date("2026-12-08T10:00:00Z") }),
    call("t3", { callStatus: "provider", turnStatus: "provider", inputTokens: 0, outputTokens: 0 }),
    call("t4", { engine: "rules", model: null, callStatus: "none", inputTokens: 0, outputTokens: 0, latencyMs: 0 }),
  ];
  const summary = summarizeCalls(rows, pricing);
  assert.equal(summary.total.calls, 4);
  assert.equal(summary.total.turns, 4);
  assert.equal(summary.total.inputTokens, 3000);
  assert.ok(Math.abs((summary.total.cost ?? 0) - 0.0135) < 1e-9);
  for (const groups of [summary.byDay, summary.byOwner, summary.byProject]) {
    assert.equal(groups.reduce((sum, group) => sum + group.inputTokens, 0), summary.total.inputTokens);
    assert.equal(groups.reduce((sum, group) => sum + group.turns, 0), summary.total.turns);
  }
  assert.deepEqual(summary.byOwner.map(({ key }) => key), ["user:u1", "guest:abcd1234"]);
  assert.equal(summary.health.retriedTurns, 1);
  assert.equal(summary.health.rulesTurns, 1);
  assert.deepEqual(summary.health.turnErrors, { provider: 1 });
  assert.deepEqual(summary.health.callErrors, { invalid_output: 1, provider: 1 });
  assert.equal(costOf(call("t", { model: "unknown" }), pricing), null);
  assert.equal(summarizeCalls([call("t", { model: "unknown" })], pricing).total.cost, null);
});

test("counts daily logins, distinct users and failures", () => {
  const days = summarizeLogins(
    [{ createdAt: at, userId: "u1" }, { createdAt: at, userId: "u1" }, { createdAt: at, userId: "u2" }],
    [{ createdAt: at }, { createdAt: new Date("2026-12-01T10:00:00Z") }],
  );
  assert.deepEqual(days, [
    { day: "2026-12-09", logins: 3, users: 2, failures: 1 },
    { day: "2026-12-01", logins: 0, users: 0, failures: 1 },
  ]);
});
