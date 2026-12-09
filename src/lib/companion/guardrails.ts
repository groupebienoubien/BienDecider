import type { ProjectBlock, ProjectFact, ProjectFieldRef } from "../conversation/contracts.ts";
import type { Operation } from "./schema.ts";

export function textViolation(text: string): string | undefined {
  if ([...text].length > 1200) return "reply_too_long";
  if ((text.match(/\?/g) ?? []).length > 1) return "multiple_questions";
  const outsideQuotes = text.replace(/«[^»]*»|“[^”]*”|"[^"]*"/gu, "");
  if (/(?<!\p{L})(?:tu|toi|ton|ta|tes)(?!\p{L})|(?<!\p{L})t['’]/iu.test(outsideQuotes)) {
    return "informal_address";
  }
  const commitment = /\b(?:garanti\w*|prom[ei]\w*|co[uû]t(?:e|era|eront)|prendra|durera|livr[ée]\w*|pr[eê]t\w*|termin[ée]\w*|assur[ée]\w*|sera|aurez|comptez|suffi\w*)\b/iu;
  const amountOrDelay = /(?:\d|un[ea]?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|vingt|trente|cent|mille|quelques)\s*(?:[\d\s,.]*\s*)?(?:[€$£]|(?:euros?|dollars?|jours?|semaines?|mois|heures?|minutes?|ans?)(?!\p{L}))|[€$£]\s*\d/iu;
  for (const sentence of text.split(/(?<!\d)[.!?]\s+|[!?\n;]|\bmais\b/iu)) {
    if (commitment.test(sentence) && amountOrDelay.test(sentence) &&
      !/\b(?:ne .{0,35}(?:pas|aucun)|sans (?:garantie|engagement)|impossible de)\b/iu.test(sentence)) {
      return "price_or_deadline_promise";
    }
  }
}

export function fieldIdentity(field: ProjectFieldRef) {
  return field.scope === "universal" ? `universal:${field.key}` : `specialized:${field.blockId}:${field.key}`;
}

function operationField(field: Extract<Operation, { op: "set_fact" | "mark_unknown" }>["field"]): ProjectFieldRef {
  return field.scope === "universal" ? field : { scope: "specialized", blockId: field.block, key: field.key };
}

export function normalizedEvidence(text: string) {
  return text.normalize("NFKC").toLocaleLowerCase("fr-FR").replace(/[’']/gu, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function guardOperations(
  operations: readonly Operation[],
  facts: readonly ProjectFact[],
  blocks: readonly ProjectBlock[],
  userText: string,
  logIgnored: () => void,
): Operation[] {
  const active = new Set(blocks.filter((block) => block.active).map((block) => block.id));
  const known = new Set(blocks.map((block) => block.id));
  const factById = new Map(facts.filter((fact) =>
    fact.field.scope === "universal" || active.has(fact.field.blockId)).map((fact) => [fact.id, fact]));
  const explicit = /(?:en fait|finalement|plut[oô]t|remplac|corrig|retir|supprim|sans\b|ne .{0,30}plus|pas (?:de|besoin))/iu.test(userText);
  const additive = /(?:\b(?:aussi|[ée]galement|ajout\w*|en plus|il manque)\b|^\s*contrainte\s*:)/iu.test(userText);
  const redundantRetirements = new Set(facts.filter((fact) => operations.some((op) =>
    op.op === "set_fact" && fieldIdentity(operationField(op.field)) === fieldIdentity(fact.field) &&
    normalizedEvidence(op.value) === normalizedEvidence(String(fact.value)))).map((fact) => fact.id));
  const retireIds = new Set(operations.flatMap((op) => op.op === "retire_fact" &&
    !redundantRetirements.has(op.factId) ? [op.factId] : []));
  const seen = new Set<string>();
  const result: Operation[] = [];
  const ordered = [
    ...operations.filter((op) => op.op === "create_block"),
    ...operations.filter((op) => op.op !== "create_block"),
  ];
  for (let op of ordered) {
    const signature = JSON.stringify(op);
    if (seen.has(signature)) { logIgnored(); continue; }
    seen.add(signature);
    if (op.op === "create_block") {
      if (known.has(op.ref) || active.has(op.ref)) { logIgnored(); continue; }
      active.add(op.ref);
      known.add(op.ref);
    } else if (op.op === "rename_block" || op.op === "remove_block") {
      const blockId = op.blockId;
      if (!active.has(blockId) || !blocks.some((block) => block.id === blockId)) {
        logIgnored(); continue;
      }
      if (op.op === "remove_block") active.delete(op.blockId);
    } else if (op.op === "retire_fact" || op.op === "flag_conflict") {
      const previous = factById.get(op.factId);
      if (!previous) { logIgnored(); continue; }
      if (op.op === "flag_conflict") {
        const differentField = op.field && fieldIdentity(operationField(op.field)) !== fieldIdentity(previous.field);
        const crossesExclusion = previous.field.scope === "universal" && op.field?.scope === "universal" &&
          (previous.field.key === "exclusions" && op.field.key === "perimetre" ||
            previous.field.key === "perimetre" && op.field.key === "exclusions");
        if (previous.status !== "confirmed" || (differentField && !crossesExclusion)) {
          logIgnored(); continue;
        }
      }
      if (op.op === "retire_fact" && previous.status === "confirmed" && !explicit) {
        logIgnored(); continue;
      }
      if (op.op === "retire_fact" && redundantRetirements.has(op.factId)) {
        logIgnored(); continue;
      }
    } else {
      if (op.field.scope === "specialized" && !active.has(op.field.block)) {
        logIgnored(); continue;
      }
      const key = fieldIdentity(operationField(op.field));
      const previous = facts.filter((fact) => fieldIdentity(fact.field) === key);
      if (op.op === "mark_unknown" && previous.some((fact) => fact.status === "confirmed")) {
        logIgnored(); continue;
      }
      if (op.op === "set_fact") {
        const { complementsFactId } = op;
        const evidence = ` ${normalizedEvidence(userText)} `;
        const value = normalizedEvidence(op.value);
        if (op.status === "confirmed" && (!value || !evidence.includes(` ${value} `))) {
          op = { ...op, status: "inferred" };
        }
        const sameValue = previous.find((fact) => normalizedEvidence(String(fact.value)) === value);
        if (sameValue) {
          if (op.status === "confirmed" && ["inferred", "to_confirm"].includes(sameValue.status)) {
            result.push({ op: "retire_fact", factId: sameValue.id }, op);
          } else logIgnored();
          continue;
        }
        const confirmed = previous.find((fact) => fact.status === "confirmed");
        const replacesFact = explicit && previous.some(({ id }) => retireIds.has(id));
        const complements = op.status === "confirmed" && previous.some((fact) =>
          fact.id === complementsFactId && fact.status === "confirmed");
        const addsToField = (additive || complements) && op.field.scope === "universal" && op.field.key !== "activite" &&
          !previous.some(({ id }) => retireIds.has(id));
        if (complementsFactId !== undefined && (!complements || !addsToField)) logIgnored();
        if (confirmed && !replacesFact && !addsToField) op = { op: "flag_conflict", factId: confirmed.id, value: op.value };
      }
    }
    result.push(op);
  }
  return result;
}
