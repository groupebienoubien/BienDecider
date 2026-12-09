import assert from "node:assert/strict";
import { test } from "node:test";
import { matchingEmail } from "../email/templates.ts";
import { messageEmailDue, notify } from "./notifications.ts";
import { allowedActions, firstName, transition, type InterestAction, type InterestState } from "./transitions.ts";

const pending: InterestState = { status: "pending", selected: false };
const accepted: InterestState = { status: "accepted", selected: false };
const selected: InterestState = { status: "accepted", selected: true };
const declined: InterestState = { status: "declined", selected: false };

test("interest transitions follow the 006 state machine and refuse everything else", () => {
  const expected: [InterestState, InterestAction, InterestState | null | "invalid"][] = [
    [pending, "accept", accepted], [pending, "decline", declined], [pending, "withdraw", null], [pending, "select", "invalid"],
    [accepted, "select", selected], [accepted, "decline", declined], [accepted, "withdraw", null], [accepted, "accept", "invalid"],
    [selected, "decline", declined], [selected, "withdraw", "invalid"], [selected, "select", "invalid"], [selected, "accept", "invalid"],
    [declined, "accept", "invalid"], [declined, "select", "invalid"], [declined, "decline", "invalid"], [declined, "withdraw", "invalid"],
  ];
  for (const [state, action, next] of expected) {
    const result = transition(state, action);
    assert.deepEqual(result, next === "invalid" ? { ok: false } : { ok: true, next }, `${JSON.stringify(state)} ${action}`);
  }
  assert.deepEqual(allowedActions(pending, "owner"), ["accept", "decline"]);
  assert.deepEqual(allowedActions(selected, "developer"), []);
  assert.equal(firstName("  Camille Durand "), "Camille");
});

test("message e-mails are throttled to one per hour and never carry content", async () => {
  const now = new Date("2026-12-09T12:00:00Z");
  assert.equal(messageEmailDue(null, now), true);
  assert.equal(messageEmailDue(new Date(now.getTime() - 59 * 60_000), now), false);
  assert.equal(messageEmailDue(new Date(now.getTime() - 60 * 60_000), now), true);

  const email = matchingEmail("message_posted", "dev@example.test", "Registre <b>", new URL("https://app.test/developpeurs/echanges/1"));
  assert.match(email.text, /Registre <b>/);
  assert.match(email.html, /Registre &lt;b&gt;/);

  const sent: unknown[] = [];
  const notifier = { transport: { async send(message: unknown) { sent.push(message); } }, appUrl: new URL("https://app.test") };
  const base = { kind: "interest_created", projectTitle: "Registre", path: "/projets/p/developpeurs/i" } as const;
  assert.equal(await notify(notifier, { ...base, recipient: { email: "a@example.test", notifyByEmail: false } }), false);
  assert.equal(await notify(null, { ...base, recipient: { email: "a@example.test", notifyByEmail: true } }), false);
  assert.equal(await notify(notifier, { ...base, recipient: { email: "a@example.test", notifyByEmail: true } }), true);
  assert.equal(sent.length, 1);
  const failing = { ...notifier, transport: { async send() { throw new Error("smtp down"); } } };
  assert.equal(await notify(failing, { ...base, recipient: { email: "a@example.test", notifyByEmail: true } }), false);
});
