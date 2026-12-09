import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProjectFact } from "./contracts.ts";
import maquetteRuntime from "./maquette-runtime.cjs";
import { activeIdeasMessageId, applyStarter, channelMetadata, displayValue, groupFacts, homeStarters, recapText, universalLabels } from "./web-presentation.mts";

test("home starters prefix the typed idea without erasing it and replace a previous starter", () => {
  const [problem, idea] = homeStarters;
  assert.equal(applyStarter("", problem), `${problem} : `);
  assert.equal(applyStarter("Je ressaisis tout", idea), `${idea} : Je ressaisis tout`);
  assert.equal(applyStarter(`${idea} : Je ressaisis tout`, problem), `${problem} : Je ressaisis tout`);
  assert.equal(applyStarter(`${idea} : `, problem), `${problem} : `);
});

test("sheet rubric labels match the maquette owner labels used by notes and recap cards", () => {
  for (const [key, label] of Object.entries(universalLabels)) {
    assert.equal(label, maquetteRuntime.fieldOwner(key), key);
  }
});

test("channel metadata distinguishes simulated WhatsApp, Web and an unknown transport without granting rights", () => {
  assert.deepEqual(channelMetadata("whatsapp"), {
    lastExchange: "WhatsApp (simulé)",
    channelStatus: "Simulation uniquement · aucun canal externe connecté",
    access: "Session invitée uniquement. Le canal ne donne aucun droit de compte.",
  });
  assert.equal(channelMetadata("web").lastExchange, "Web");
  assert.equal(channelMetadata(null).lastExchange, "Aucun échange");
  assert.deepEqual(channelMetadata("web", "account"), {
    lastExchange: "Web",
    channelStatus: "Compte Web · aucun canal externe connecté",
    access: "Projet rattaché à votre compte. Le canal ne donne aucun droit supplémentaire.",
  });
  assert.match(channelMetadata(null).channelStatus, /^Session invitée Web/);
  assert.deepEqual(channelMetadata("future-channel"), {
    lastExchange: "Canal inconnu",
    channelStatus: "Statut du canal indisponible",
    access: "Session invitée uniquement. Le canal ne donne aucun droit de compte.",
  });
});

test("the sheet groups a rubric once, preserves uncertainty and isolates specialized blocks", () => {
  const fact: ProjectFact = {
    id: "confirmed", field: { scope: "universal", key: "perimetre" }, value: "Registre partagé",
    status: "confirmed", source: { kind: "user", messageId: "message" },
  };
  const facts: ProjectFact[] = [
    fact,
    { ...fact, id: "suggestion", value: "Tablette", status: "inferred" },
    { ...fact, id: "unknown", value: null, status: "unknown" },
    { ...fact, id: "block-a", field: { scope: "specialized", blockId: "a", key: "perimetre" }, status: "to_confirm" },
    { ...fact, id: "block-b", field: { scope: "specialized", blockId: "b", key: "perimetre" }, status: "conflicted" },
  ];
  const groups = groupFacts(facts);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].label, "Pour commencer");
  assert.deepEqual(groups[0].facts.map(({ status }) => status), ["confirmed", "inferred", "unknown"]);
  assert.notEqual(groups[1].id, groups[2].id);
  assert.equal(groups[1].facts[0].status, "to_confirm");
  assert.equal(groups[2].facts[0].status, "conflicted");
  assert.deepEqual(facts.map(({ id }) => id), ["confirmed", "suggestion", "unknown", "block-a", "block-b"]);
});

test("only the latest assistant reply keeps its ideas selectable", () => {
  const ideas = {
    notes: [],
    card: { type: "ideas" as const, lead: "", intro: "Voici", ask: "Laquelle ?", items: [] },
  };
  const offered = { id: "ideas", role: "assistant", display: ideas };
  assert.equal(activeIdeasMessageId([offered]), "ideas");
  assert.equal(activeIdeasMessageId([offered, { id: "answer", role: "user" }]), null);
  assert.equal(activeIdeasMessageId([{ id: "plain", role: "assistant" }]), null);
  assert.equal(activeIdeasMessageId([]), null);
});

test("structured values stay readable and an explicit unknown is not a confirmed empty value", () => {
  assert.equal(displayValue(["Tablette", "Registre"]), "Tablette · Registre");
  assert.equal(displayValue(null), "À préciser");
  assert.equal(displayValue(false), "false");
  assert.equal(displayValue({ type: "application" }), '{"type":"application"}');
});

test("the Web sheet puts titled active blocks after universal rubrics and hides retired or foreign blocks", () => {
  const base: ProjectFact = {
    id: "activity", field: { scope: "universal", key: "activite" }, value: "Atelier",
    status: "confirmed", source: { kind: "user", messageId: "source" },
  };
  const groups = groupFacts([
    { ...base, id: "special", field: { scope: "specialized", blockId: "active", key: "places" } },
    { ...base, id: "retired", field: { scope: "specialized", blockId: "retired", key: "secret" } },
    base,
    { ...base, id: "foreign", field: { scope: "specialized", blockId: "foreign", key: "secret" } },
  ], [
    { id: "active", title: "Fabrique", active: true, position: 1, schemaVersion: 2, type: "other" },
    { id: "empty", title: "Prochain atelier", active: true, position: 2, schemaVersion: 1, type: "other" },
    { id: "retired", title: "Ancien atelier", active: false, position: 0, schemaVersion: 3, type: "other" },
  ]);
  assert.deepEqual(groups.map(({ label }) => label), ["Votre activité", "Fabrique", "Prochain atelier"]);
  assert.deepEqual(groups.flatMap(({ facts }) => facts.map(({ id }) => id)), ["activity", "special"]);
});

test("the copied recap keeps labels, values and sections readable as plain text", () => {
  assert.equal(recapText([
    { label: "Votre activité", values: ["Restaurant"] },
    { section: "Coaching", label: "Public visé", values: ["Restaurateurs", "Indépendants"] },
    { section: "Coaching", label: "Réussite", values: ["Plus de demandes"] },
  ]), "Votre activité : Restaurant\n\nCoaching\nPublic visé : Restaurateurs · Indépendants\nRéussite : Plus de demandes");
});