import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProjectBlock, ProjectFact } from "../conversation/contracts.ts";
import { buildBrief } from "./brief.ts";

function fact(id: string, field: ProjectFact["field"], value: ProjectFact["value"], status: ProjectFact["status"] = "confirmed"): ProjectFact {
  return { id, field, value, status, source: { kind: "user", messageId: `message-${id}` } };
}

const activeBlock: ProjectBlock = {
  id: "internal-block-id", type: "application", title: "Application mobile", active: true, position: 0, schemaVersion: 1,
};

function input(overrides: Partial<Parameters<typeof buildBrief>[0]> = {}) {
  return {
    title: "Suivi des commandes",
    sector: "Commerce",
    approach: "Outil existant",
    maturity: "ready_to_share" as const,
    blocks: [activeBlock],
    facts: [
      fact("fact-1", { scope: "universal", key: "probleme" }, "Les commandes arrivent par téléphone."),
      fact("fact-2", { scope: "specialized", blockId: activeBlock.id, key: "fonctionnalites" }, "Consulter le statut"),
    ],
    ...overrides,
  };
}

test("buildBrief keeps user wording and only emits the public brief fields", () => {
  const brief = buildBrief(input());
  assert.equal(brief.title, "Suivi des commandes");
  assert.equal(brief.fields.find(({ key }) => key === "probleme")?.items[0].value, "Les commandes arrivent par téléphone.");
  assert.deepEqual(brief.blocks, [{
    title: "Application mobile",
    fields: [{ key: "fonctionnalites", label: "Ce qu'il doit permettre", items: [{ value: "Consulter le statut", status: "confirmed" }], toClarify: false }],
  }]);
  assert.doesNotMatch(JSON.stringify(brief), /internal-block-id|fact-1|message-fact|ownerId|conversation/i);
});

test("buildBrief omits inactive block data and marks inferred and unknown items to clarify", () => {
  const brief = buildBrief(input({
    blocks: [{ ...activeBlock, active: false }],
    facts: [
      fact("suggestion", { scope: "universal", key: "objectif" }, "Gagner du temps", "inferred"),
      fact("unknown", { scope: "universal", key: "actuel" }, null, "unknown"),
      fact("hidden", { scope: "specialized", blockId: activeBlock.id, key: "secret" }, "Ne pas publier"),
    ],
  }));
  assert.equal(brief.fields.find(({ key }) => key === "objectif")?.toClarify, true);
  assert.equal(brief.fields.find(({ key }) => key === "actuel")?.items[0].value, "À préciser");
  assert.deepEqual(brief.blocks, []);
  assert.doesNotMatch(JSON.stringify(brief), /Ne pas publier/);
});

test("buildBrief refuses projects that are not publishable", () => {
  assert.throws(() => buildBrief(input({ maturity: "need_clarified" })), /ready to share/);
  assert.throws(() => buildBrief(input({
    facts: [fact("conflict", { scope: "universal", key: "objectif" }, "À arbitrer", "conflicted")],
  })), /conflicts/);
});
