import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createConversationState,
  getMaturity,
  resumeConversation,
  sendConversationTurn,
} from "./maquette-engine.mts";

async function send(state: Awaited<ReturnType<typeof sendConversationTurn>>["state"], text: string) {
  return sendConversationTurn(state, { kind: "text", text });
}

function awaitingType(state: Awaited<ReturnType<typeof sendConversationTurn>>["state"]) {
  const { awaiting } = state;
  return awaiting && typeof awaiting === "object" && !Array.isArray(awaiting) && "type" in awaiting
    ? awaiting.type
    : null;
}

test("runs the maquette dialogue rules without browser globals", async () => {
  assert.equal(typeof globalThis, "object");
  assert.equal("document" in globalThis, false);
  assert.equal("window" in globalThis, false);

  const first = await send(createConversationState(), "Bonjour");
  assert.match(first.reply, /Racontez-moi ce qui vous amène/);
  assert.equal(first.maturity.level, 0);
  assert.equal(first.state.conversation.length, 2);
  assert.equal("history" in first.state, false);
});

test("preserves fact provenance, uncertainty, conflict and recap decisions across turns", async () => {
  let state = createConversationState();
  for (const text of [
    "Je veux une application de réservation pour mon club de padel avec paiement.",
    "Les adhérents appellent le club ou envoient un SMS, et on note sur un cahier.",
    "On rate des réservations et on a des doubles réservations.",
    "Les adhérents et l’équipe du club.",
    "Que les adhérents réservent seuls, sans appeler.",
    "Finalement sans paiement.",
  ]) {
    state = (await send(state, text)).state;
  }
  assert.match(state.facts.actuel.map((fact) => fact.value).join(" "), /appellent le club/);
  assert.ok(state.facts.exclusions.some((fact) => /paiement/i.test(fact.value)));
  assert.ok(
    state.conversation.some((message) =>
      message.who === "user" &&
      state.facts.actuel.some((fact) => fact.source === message.id),
    ),
    "facts retain the exact source user message",
  );

  state = (await send(state, "Avant la saison de printemps.")).state;
  state = (await send(state, "Zéro double réservation et moitié moins d’appels.")).state;
  assert.equal(awaitingType(state), "recap");
  assert.equal(getMaturity(state).level, 1);
  state = (await send(state, "Oui, c’est fidèle")).state;
  assert.equal(getMaturity(state).level, 2);

  let conflictState = createConversationState();
  conflictState = (await send(conflictState, "Je tiens une pizzeria")).state;
  conflictState = (await send(conflictState, "Je suis traiteur")).state;
  assert.equal(awaitingType(conflictState), "conflict");
  assert.ok(conflictState.facts.activite.some((fact) => /pizzeria/i.test(fact.value)));
  conflictState = (await send(conflictState, "Je retiens la nouvelle")).state;
  assert.ok(conflictState.facts.activite.some((fact) => /traiteur/i.test(fact.value)));
});

test("supports quick replies and idempotent conversation resumption", async () => {
  let state = createConversationState();
  for (const text of [
    "Je suis kiné, et franchement l’administratif me tue",
    "Les relances de patients qui oublient leurs rendez-vous",
    "Moi et ma secrétaire",
    "Moins de rendez-vous ratés",
  ]) {
    state = (await send(state, text)).state;
  }
  const selected = state.quick.find((action) => action.send);
  assert.ok(selected);
  const replied = await sendConversationTurn(state, { kind: "quick_reply", actionId: selected.send! });
  assert.equal(replied.state.conversation.at(-2)?.text, selected.send);

  const resumed = resumeConversation(replied.state);
  assert.match(resumed.text ?? "", /Bon retour/);
  assert.equal(resumeConversation(resumed.state).text, null);
});

test("rejects quick-reply identifiers not present in the current state", async () => {
  await assert.rejects(
    sendConversationTurn(createConversationState(), { kind: "quick_reply", actionId: "forged" }),
    /not available/,
  );
});

test("turns and resumes preserve the input snapshot without storing undo-history copies", async () => {
  const state = createConversationState();
  const original = JSON.stringify(state);
  const result = await send(state, "Je suis plombier et je perds trop de temps à préparer mes devis.");
  assert.equal(JSON.stringify(state), original);
  assert.equal("history" in result.state, false);

  const resumed = resumeConversation(result.state);
  assert.equal("history" in resumed.state, false);
});
