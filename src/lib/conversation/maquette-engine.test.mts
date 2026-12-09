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
  assert.match(first.response.text, /Racontez-moi ce qui vous amène/);
  assert.equal(first.maturity, "exploration");
  assert.equal(first.state.conversation.length, 2);
  assert.equal("history" in first.state, false);
  assert.equal(first.response.messageId, first.state.conversation.at(-1)?.id);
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
  const inferredFact = Object.values(state.facts).flat().find((fact) => fact.status === "déduit");
  assert.ok(inferredFact);
  assert.equal(getMaturity(state).level, 0);
  state = (await sendConversationTurn(state, {
    kind: "quick_reply",
    actionId: `confirm:${inferredFact.id}`,
  })).state;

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

test("exposes the maquette notes and rich cards next to the complete text reply", async () => {
  const first = await send(createConversationState(), "Je suis kiné, et franchement l’administratif me tue");
  assert.ok(first.response.display.notes.some((note) => note.label === "Votre activité" && /kiné/i.test(note.value)));
  assert.equal(first.response.display.card, null);

  let state = first.state;
  for (const text of ["Les relances de patients qui oublient leurs rendez-vous", "Moi et ma secrétaire", "Moins de rendez-vous ratés"]) {
    state = (await send(state, text)).state;
  }
  const ideas = await send(state, "Proposez-moi des pistes");
  const card = ideas.response.display.card;
  assert.ok(card?.type === "ideas");
  assert.equal(card.items.length, 3);
  assert.ok(ideas.response.text.includes(card.items[0].title), "the text reply stays self-sufficient");

  let recapState = createConversationState();
  const turns = [
    "Je veux une application de réservation pour mon club de padel avec paiement.",
    "Les adhérents appellent le club ou envoient un SMS, et on note sur un cahier.",
    "On rate des réservations et on a des doubles réservations.",
    "Les adhérents et l’équipe du club.",
    "Que les adhérents réservent seuls, sans appeler.",
    "Finalement sans paiement.",
  ];
  for (const text of turns) recapState = (await send(recapState, text)).state;
  const pending = Object.values(recapState.facts).flat().find((fact) => fact.status === "déduit");
  assert.ok(pending);
  let withheld = (await send(recapState, "Avant la saison de printemps.")).state;
  const deferred = await send(withheld, "Zéro double réservation et moitié moins d’appels.");
  assert.match(deferred.response.text, /Avant de valider le récapitulatif/);
  assert.equal(deferred.response.display.card, null, "a withheld recap never shows a stale card");

  withheld = (await sendConversationTurn(recapState, { kind: "quick_reply", actionId: `confirm:${pending.id}` })).state;
  withheld = (await send(withheld, "Avant la saison de printemps.")).state;
  const recap = await send(withheld, "Zéro double réservation et moitié moins d’appels.");
  const recapCard = recap.response.display.card;
  assert.ok(recapCard?.type === "recap");
  assert.ok(recapCard.rows.some((row) => row.label === "Votre activité" && row.values.length > 0));
});

test("rejects quick-reply identifiers not present in the current state", async () => {
  await assert.rejects(
    sendConversationTurn(createConversationState(), { kind: "quick_reply", actionId: "forged" }),
    /not available/,
  );
});

test("exports immutable, sourced facts with distinct statuses for uncertainty and conflict", async () => {
  const tentative = await send(
    createConversationState(),
    "Je dois préparer des commandes pour mes collègues afin de suivre les départs. Première version : peut-être un registre.",
  );
  assert.equal(tentative.facts.find((fact) => fact.field.scope === "universal" && fact.field.key === "perimetre")?.status, "to_confirm");
  assert.ok(tentative.changes.some((change) => change.kind === "add_fact"));

  let state = createConversationState();
  state = (await send(state, "Je suis plombier et je perds trop de temps à préparer mes devis.")).state;
  state = (await send(state, "Je ne sais pas")).state;
  const acceptedUnknown = await send(state, "Je ne sais pas");
  const unknown = acceptedUnknown.facts.find((fact) =>
    fact.field.scope === "universal" && fact.field.key === "actuel" && fact.status === "unknown",
  );
  assert.equal(unknown?.value, null);
  assert.ok(
    acceptedUnknown.state.conversation.some((message) =>
      message.who === "user" && message.id === unknown?.source.messageId,
    ),
  );

  let conflictState = createConversationState();
  conflictState = (await send(conflictState, "Je tiens une pizzeria")).state;
  const conflict = await send(conflictState, "Je suis traiteur");
  const proposal = conflict.facts.find((fact) => fact.status === "conflicted");
  assert.equal(proposal?.field.scope, "universal");
  assert.equal(proposal?.field.key, "activite");
  assert.ok(conflict.changes.some((change) =>
    change.kind === "add_fact" && change.fact.status === "conflicted",
  ));
});

test("fact corrections emit a replacement with a new immutable identifier", async () => {
  let state = createConversationState();
  const initial = await send(
    state,
    "Je veux une application mobile pour mes clients afin de commander en ligne.",
  );
  state = initial.state;
  const oldFact = state.facts.perimetre[0];
  const correction = await send(state, "En fait non, plutôt un simple site web");
  const replacement = correction.changes.find((change) =>
    change.kind === "replace_fact" && change.previousFactId === oldFact.id,
  );
  assert.ok(replacement && replacement.kind === "replace_fact");
  assert.notEqual(replacement.fact.id, oldFact.id);
  assert.equal(correction.state.facts.perimetre[0].id, replacement.fact.id);
});

test("keeps inferred facts pending until the user explicitly confirms or rejects them", async () => {
  const first = await send(
    createConversationState(),
    "Je veux une application mobile pour mes clients.",
  );
  const inferred = first.facts.find((fact) =>
    fact.field.scope === "universal" &&
    fact.field.key === "utilisateurs" &&
    fact.status === "inferred",
  );
  assert.ok(inferred);
  assert.ok(first.quickActions.some((action) => action.id === `confirm:${inferred.id}`));

  const next = await send(first.state, "Les adhérents appellent le club ou envoient un SMS.");
  assert.equal(next.facts.find((fact) => fact.id === inferred.id)?.status, "inferred");
  assert.ok(
    next.changes.every((change) =>
      change.kind !== "replace_fact" || change.previousFactId !== inferred.id,
    ),
  );

  const confirmAction = next.quickActions.find((action) => action.id === `confirm:${inferred.id}`);
  assert.ok(confirmAction);
  const confirmed = await sendConversationTurn(next.state, {
    kind: "quick_reply",
    actionId: confirmAction.id,
  });
  const replacement = confirmed.changes.find((change) =>
    change.kind === "replace_fact" && change.previousFactId === inferred.id,
  );
  assert.ok(replacement && replacement.kind === "replace_fact");
  assert.equal(replacement.fact.status, "confirmed");
  const confirmationMessage = confirmed.state.conversation.at(-2);
  assert.equal(confirmationMessage?.who, "user");
  assert.equal(replacement.fact.source.messageId, confirmationMessage?.id);

  const reject = await send(
    createConversationState(),
    "Je veux une application mobile pour mes clients.",
  );
  const rejectedId = reject.facts.find((fact) => fact.status === "inferred")?.id;
  assert.ok(rejectedId);
  const rejected = await sendConversationTurn(reject.state, {
    kind: "quick_reply",
    actionId: `reject:${rejectedId}`,
  });
  assert.ok(!rejected.facts.some((fact) => fact.id === rejectedId));
  assert.ok(rejected.changes.some((change) =>
    change.kind === "remove_fact" && change.factId === rejectedId,
  ));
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
