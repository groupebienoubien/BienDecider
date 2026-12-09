import { randomUUID } from "node:crypto";
import type {
  BlockChange, ProjectBlock, ProjectChange, ProjectFact, ProjectFieldRef, ProjectMaturity, ResponseDisplay,
} from "../conversation/contracts.ts";
import { displayValue, universalLabels } from "../conversation/web-presentation.mts";
import { fieldIdentity } from "./guardrails.ts";
import type { CompanionOutput, LlmDialogue, Operation } from "./schema.ts";

const essentials = ["activite", "probleme", "utilisateurs", "objectif"] as const;
const optionalUnknown = ["actuel", "contraintes", "reussite"] as const;

export function projectMaturity(facts: readonly ProjectFact[], summaryValidated: boolean): ProjectMaturity {
  const inField = (key: string) => facts.filter((fact) => fact.field.scope === "universal" && fact.field.key === key);
  const confirmed = (key: string) => {
    const items = inField(key);
    return items.length > 0 && items.every((fact) => fact.status === "confirmed" || fact.status === "inferred");
  };
  if (facts.some((fact) => fact.status === "conflicted") || !essentials.every(confirmed)) return "exploration";
  const ready = confirmed("perimetre") && optionalUnknown.every((key) => {
    const items = inField(key);
    return items.length > 0 && items.every((fact) => ["confirmed", "inferred", "unknown"].includes(fact.status));
  });
  return ready && summaryValidated ? "ready_to_share" : "need_clarified";
}

export function applyOperations(
  operations: readonly Operation[],
  previousFacts: readonly ProjectFact[],
  previousBlocks: readonly ProjectBlock[],
  sourceMessageId: string,
) {
  const facts = [...previousFacts];
  const blocks = previousBlocks.map((block) => ({ ...block }));
  const changes: ProjectChange[] = [];
  const blockChanges: BlockChange[] = [];
  const conflicts = new Map<string, string>();
  const references = new Map<string, string>();
  const retired = new Map<string, ProjectFact>();
  const retire = (fact: ProjectFact) => {
    const index = facts.findIndex((item) => item.id === fact.id);
    if (index < 0) return;
    facts.splice(index, 1);
    retired.set(fieldIdentity(fact.field), fact);
    changes.push({ kind: "remove_fact", factId: fact.id });
  };
  // Retirements precede additions regardless of the ordering proposed by the model.
  for (const op of operations) {
    if (op.op !== "retire_fact") continue;
    const fact = facts.find((item) => item.id === op.factId);
    if (fact) retire(fact);
  }
  const add = (field: ProjectFieldRef, value: string | null, status: ProjectFact["status"]) => {
    const existing = facts.find((fact) => fieldIdentity(fact.field) === fieldIdentity(field) &&
      fact.value === value && fact.status === status);
    if (existing) return existing;
    const fact: ProjectFact = {
      id: randomUUID(), field, value, status,
      source: { kind: status === "confirmed" || status === "unknown" || status === "to_confirm" ? "user" : "ai", messageId: sourceMessageId },
    };
    const old = retired.get(fieldIdentity(field));
    if (old) {
      const index = changes.findIndex((change) => change.kind === "remove_fact" && change.factId === old.id);
      changes[index] = { kind: "replace_fact", previousFactId: old.id, fact };
      retired.delete(fieldIdentity(field));
    } else {
      changes.push({ kind: "add_fact", fact });
    }
    facts.push(fact);
    return fact;
  };
  for (const op of operations) {
    switch (op.op) {
      case "create_block": {
        const block: ProjectBlock = {
          id: randomUUID(), type: op.type, title: op.title, active: true,
          position: Math.max(-1, ...blocks.map((item) => item.position)) + 1, schemaVersion: 1,
        };
        references.set(op.ref, block.id);
        blocks.push(block);
        blockChanges.push({ kind: "create_block", block: { ...block } });
        break;
      }
      case "rename_block":
      case "remove_block": {
        const block = blocks.find((item) => item.id === op.blockId && item.active);
        if (!block) break;
        if (op.op === "rename_block") {
          if (block.title === op.title) break;
          blockChanges.push({ kind: "rename_block", blockId: block.id, previousTitle: block.title, title: op.title });
          block.title = op.title;
          block.schemaVersion++;
        } else {
          block.active = false;
          block.schemaVersion++;
          blockChanges.push({ kind: "remove_block", blockId: block.id });
        }
        break;
      }
      case "flag_conflict": {
        const fact = previousFacts.find((item) => item.id === op.factId);
        if (fact) {
          const disputed = add(op.field?.scope === "universal" ? op.field : fact.field, op.value, "conflicted");
          if (!conflicts.has(disputed.id)) conflicts.set(disputed.id, fact.id);
        }
        break;
      }
      case "set_fact":
      case "mark_unknown": {
        const field: ProjectFieldRef = op.field.scope === "universal" ? op.field : {
          scope: "specialized", key: op.field.key, blockId: references.get(op.field.block) ?? op.field.block,
        };
        add(field, op.op === "set_fact" ? op.value : null, op.op === "set_fact" ? op.status : "unknown");
        if (op.op === "mark_unknown" && op.field.scope === "universal") {
          add({ scope: "universal", key: "hypotheses" }, `${universalLabels[op.field.key]} : à préciser`, "unknown");
        }
        break;
      }
    }
  }
  return { facts, blocks, changes, blockChanges, conflicts };
}

const recapOrder = [
  "activite", "probleme", "utilisateurs", "objectif", "actuel", "perimetre", "exclusions", "contraintes", "reussite", "hypotheses",
] as const;

// Universal rubrics in reading order, then one section per active block; empty rubrics are omitted.
export function recapRows(facts: readonly ProjectFact[], blocks: readonly ProjectBlock[]) {
  const values = (items: readonly ProjectFact[]) => [...new Set(items.map((fact) => displayValue(fact.value)))];
  const rows: { label: string; values: string[]; section?: string }[] = recapOrder.flatMap((key) => {
    const items = facts.filter(({ field }) => field.scope === "universal" && field.key === key);
    return items.length ? [{ label: universalLabels[key], values: values(items) }] : [];
  });
  for (const block of blocks.filter((item) => item.active).toSorted((a, b) => a.position - b.position)) {
    const keys = new Map<string, ProjectFact[]>();
    for (const fact of facts) {
      if (fact.field.scope !== "specialized" || fact.field.blockId !== block.id) continue;
      keys.set(fact.field.key, [...keys.get(fact.field.key) ?? [], fact]);
    }
    for (const [key, items] of keys) {
      rows.push({ section: block.title, label: specializedLabel(key), values: values(items) });
    }
  }
  return rows;
}

const specializedLabels: Record<string, string> = {
  public: "Qui est visé", utilisateurs: "Qui est visé", objectif: "Ce que vous voulez obtenir",
  reussite: "Comment saurez-vous que ça marche", fonctionnalites: "Ce qu'il doit permettre",
};

export function specializedLabel(key: string) {
  const known = specializedLabels[key];
  if (known) return known;
  const words = key.replace(/_/gu, " ");
  return words.charAt(0).toLocaleUpperCase("fr-FR") + words.slice(1);
}

export function responseDisplay(
  output: CompanionOutput,
  facts: readonly ProjectFact[],
  blocks: readonly ProjectBlock[],
  changes: readonly ProjectChange[],
): { text: string; display: ResponseDisplay } {
  const label = (field: ProjectFieldRef) => field.scope === "universal" ? universalLabels[field.key]
    : `${blocks.find((block) => block.id === field.blockId)?.title ?? ""} · ${specializedLabel(field.key)}`;
  const notes = changes.flatMap((change) => {
    if (change.kind === "remove_fact" || !["confirmed", "inferred", "to_confirm"].includes(change.fact.status)) return [];
    const { fact } = change;
    if (fact.status !== "confirmed" && fact.status !== "inferred" && fact.status !== "to_confirm") return [];
    return [{ label: label(fact.field), value: displayValue(fact.value), status: fact.status }];
  });
  if (output.intent === "ideas" && output.ideas) {
    const items = output.ideas.map((idea, index) => ({ n: index + 1, ...idea }));
    return {
      text: `${output.reply}\n${items.map((item) => `${item.n}. ${item.title} (${item.kind}) : ${item.why} Limite : ${item.limit}`).join("\n")}`,
      display: { notes, card: { type: "ideas", lead: "", intro: output.reply, ask: "", items } },
    };
  }
  if (output.intent === "recap") {
    const rows = recapRows(facts, blocks);
    return {
      text: `${output.reply}\n${rows.map((row) => `${row.section ? `${row.section} · ` : ""}${row.label} : ${row.values.join(" · ")}`).join("\n")}`,
      display: { notes, card: { type: "recap", lead: "", intro: output.reply, ask: "", rows } },
    };
  }
  return { text: output.reply, display: { notes, card: null } };
}

export function isRecapConfirmation(text: string) {
  return /^(?:oui(?:\s*,?\s*c['’]est (?:fid[èe]le|bon|exact))?|ok(?:ay)?|d['’]accord|je valide(?: le r[ée]capitulatif)?|c['’]est (?:fid[èe]le|bon|exact))[\s.!]*$/iu.test(text.trim());
}

export function updateMemory(
  previous: LlmDialogue["memory"], output: CompanionOutput, userText: string,
  facts: readonly ProjectFact[], changed: boolean, conflicts: ReadonlyMap<string, string>,
): LlmDialogue["memory"] {
  const pending = [...essentials, "actuel", "perimetre", "contraintes", "reussite"] as const;
  const next = pending.find((key) => !facts.some((fact) =>
    fact.field.scope === "universal" && fact.field.key === key)) ?? null;
  const asked = { ...previous.asked };
  const unknownTries = { ...previous.unknownTries };
  if (previous.pending && /(?:ne sais pas|aucune id[ée]e|ignore)/iu.test(userText)) {
    unknownTries[previous.pending] = (unknownTries[previous.pending] ?? 0) + 1;
  }
  if (output.intent === "ask" && next) asked[next] = (asked[next] ?? 0) + 1;
  const confirmsRecap = previous.recapOffered && !changed && !facts.some(({ status }) => status === "conflicted") &&
    isRecapConfirmation(userText);
  return {
    asked, unknownTries, pending: next,
    ideasOffered: previous.ideasOffered || output.intent === "ideas",
    recapOffered: output.intent === "recap" || previous.recapOffered && !changed,
    summaryValidated: !changed && (previous.summaryValidated || confirmsRecap),
    awaiting: facts.flatMap<LlmDialogue["memory"]["awaiting"][number]>((fact) => {
      if (fact.status === "inferred" || fact.status === "to_confirm") return [{ factId: fact.id, kind: "confirmation" }];
      if (fact.status !== "conflicted") return [];
      const existing = previous.awaiting.find((item) => item.kind === "conflict" && item.factId === fact.id);
      const previousFactId = (existing?.kind === "conflict" ? existing.previousFactId : undefined) ?? conflicts.get(fact.id);
      return [{ factId: fact.id, kind: "conflict", ...(previousFactId ? { previousFactId } : {}) }];
    }),
  };
}
