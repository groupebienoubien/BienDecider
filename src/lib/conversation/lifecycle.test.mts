import assert from "node:assert/strict";
import { test } from "node:test";
import type { CoreCommand } from "./contracts.ts";
import { prepareSubmission, resumeConversation, startConversation } from "./lifecycle.mts";

const now = new Date("2026-12-08T20:00:00Z");
const later = new Date("2026-12-09T20:00:00Z");
const session = { id: "session", expiresAt: later, invalidatedAt: null };
const target = { conversationId: "conversation", projectId: "project" };
const input = { ...target, expiresAt: null };
const command: CoreCommand = {
  ...target,
  anonymousSessionId: session.id,
  channel: "web",
  content: { kind: "text", text: "Un nouveau projet" },
  idempotencyKey: "first-turn",
  expectedProjectVersion: 0,
};

function start() {
  const started = startConversation(session, input, now);
  assert.equal(started.status, "created");
  return started.state;
}

test("creates and resumes the same anonymous project without trusting a channel identity", () => {
  const state = start();
  assert.equal(state.anonymousSessionId, session.id);
  assert.equal(state.projectVersion, 0);
  assert.deepEqual(resumeConversation(session, target, state, now), { status: "resumed", state });
  assert.deepEqual(resumeConversation({ ...session, id: "other" }, target, state, now), {
    status: "not_found",
  });
  assert.deepEqual(resumeConversation(session, { ...target, projectId: "other" }, state, now), {
    status: "not_found",
  });
});

test("replays a recorded turn after a newer version without executing it again", async () => {
  const recorded = await prepareSubmission(session, start(), command, now, async () => undefined, async () => ({
    status: "processed",
    response: { messageId: "response", text: "Quel problème veux-tu résoudre ?" },
    changes: [],
    projectVersion: 1,
    maturity: "exploration",
    quickActions: [{ id: "explore", label: "Explorer" }],
    consentEvents: [],
    summaryValidated: false,
  }));
  assert.equal(recorded.kind, "new");

  const state = { ...start(), projectVersion: 2 };
  const retry = (submission: CoreCommand) =>
    prepareSubmission(session, state, submission, now, async (key) => {
      assert.deepEqual(key, {
        conversationId: target.conversationId,
        channel: "web",
        idempotencyKey: submission.idempotencyKey,
      });
      return key.idempotencyKey === recorded.key.idempotencyKey ? recorded : undefined;
    }, () => assert.fail("a replay or rejection must not execute a turn"));

  assert.deepEqual(await retry(command), { kind: "replayed", result: recorded.result });
  for (const changed of [
    { ...command, content: { kind: "text", text: "Un autre projet" } } satisfies CoreCommand,
    { ...command, expectedProjectVersion: 2 },
  ]) {
    assert.deepEqual(await retry(changed), { kind: "rejected", result: { status: "idempotency_conflict" } });
  }
  assert.deepEqual(await retry({ ...command, idempotencyKey: "new-submission" }), {
    kind: "rejected",
    result: { status: "version_conflict", currentProjectVersion: 2 },
  });
});

test("checks ownership and expiration before looking up a prior submission", async () => {
  const state = start();
  assert.deepEqual(startConversation(session, input, later), { status: "expired" });
  assert.deepEqual(resumeConversation({ ...session, invalidatedAt: now }, target, state, now), {
    status: "not_found",
  });

  const whatsapp: CoreCommand = { ...command, channel: "whatsapp", channelIdentityId: "sender" };
  const submit = (verifiedSession: typeof session, submission: CoreCommand) =>
    prepareSubmission(verifiedSession, { ...state, expiresAt: now }, submission, now,
      () => assert.fail("an inaccessible conversation must not be looked up"),
      () => assert.fail("an inaccessible conversation must not execute a turn"),
    );
  const other = { ...session, id: "other" };
  assert.deepEqual(await submit(other, whatsapp), { kind: "rejected", result: { status: "not_found" } });
  assert.deepEqual(await submit(other, { ...whatsapp, anonymousSessionId: other.id }), {
    kind: "rejected",
    result: { status: "not_found" },
  });
  assert.deepEqual(await submit(session, whatsapp), { kind: "rejected", result: { status: "expired" } });
});
