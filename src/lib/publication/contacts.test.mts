import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProjectBlock, ProjectFact } from "../conversation/contracts.ts";
import { detectContacts } from "./contacts.ts";

function fact(id: string, field: ProjectFact["field"], value: string): ProjectFact {
  return { id, field, value, status: "confirmed", source: { kind: "user", messageId: `source-${id}` } };
}

test("detectContacts finds contact details in title, universal fields and active blocks", () => {
  const block: ProjectBlock = {
    id: "block-1", type: "other", title: "Détails", active: true, position: 0, schemaVersion: 1,
  };
  const leaks = detectContacts({
    title: "Projet pour contact@example.fr",
    blocks: [block],
    facts: [
      fact("phone", { scope: "universal", key: "objectif" }, "Appelez le +33 6 12 34 56 78"),
      fact("address", { scope: "specialized", blockId: block.id, key: "adresse" }, "12 rue des Lilas"),
      fact("handle", { scope: "specialized", blockId: block.id, key: "contact" }, "Écrivez à @atelier_bleu"),
      fact("hidden", { scope: "specialized", blockId: "inactive", key: "contact" }, "https://example.com"),
    ],
  });
  assert.deepEqual(leaks.map(({ fieldKey, kind }) => [fieldKey, kind]), [
    ["title", "e-mail"],
    ["objectif", "téléphone"],
    ["adresse", "adresse"],
    ["contact", "identifiant de messagerie"],
  ]);
  assert.equal(leaks[2].blockId, block.id);
  assert.ok(leaks.every(({ excerpt }) => [...excerpt].length <= 60));
});

test("detectContacts accepts common formats without flagging ordinary amounts, dates or lowercase street fragments", () => {
  const leaks = detectContacts({
    title: "Réduire un délai de 2 semaines",
    blocks: [],
    facts: [
      fact("amount", { scope: "universal", key: "objectif" }, "Le budget est de 2 000 euros."),
      fact("date", { scope: "universal", key: "actuel" }, "Revue prévue le 12/12/2026."),
      fact("street-fragment", { scope: "universal", key: "perimetre" }, "Le quartier évoqué est 2 rue"),
      fact("international", { scope: "universal", key: "contraintes" }, "Numéro +1 (415) 555-2671"),
      fact("www", { scope: "universal", key: "exclusions" }, "Voir www.example.com/info"),
    ],
  });

  assert.deepEqual(leaks.map(({ fieldKey, kind }) => [fieldKey, kind]), [
    ["contraintes", "téléphone"],
    ["exclusions", "lien"],
  ]);
});

test("detectContacts covers postal variants, block titles and rubric names, with bounded Unicode excerpts", () => {
  const block: ProjectBlock = { id: "block-1", type: "other", title: "Lien www.example.fr", active: true, position: 0, schemaVersion: 1 };
  const leaks = detectContacts({
    title: "🙂".repeat(80) + " 12 rue de la Paix",
    blocks: [block],
    facts: [
      fact("key", { scope: "specialized", blockId: block.id, key: "contact@example.fr" }, "À retirer"),
      fact("address", { scope: "universal", key: "contraintes" }, "4 avenue de l’Église"),
      fact("amount", { scope: "universal", key: "objectif" }, "Éviter le numéro 12306123456789012345 dans le titre"),
      fact("block-field", { scope: "specialized", blockId: block.id, key: "title" }, "@atelier_bleu"),
    ],
  });
  assert.deepEqual(leaks.map(({ fieldKey, kind, inLabel }) => [fieldKey, kind, Boolean(inLabel)]), [
    ["title", "adresse", false],
    ["title", "lien", false],
    ["contact@example.fr", "e-mail", true],
    ["contraintes", "adresse", false],
    ["title", "identifiant de messagerie", false],
  ]);
  assert.ok(leaks.every(({ excerpt }) => [...excerpt].length <= 60));
  assert.match(leaks[0].excerpt, /rue de la Paix/);
  assert.equal(leaks[1].blockTitle, true);
  assert.equal(leaks.at(-1)?.blockTitle, undefined, "a field named title is not a block title");
});
