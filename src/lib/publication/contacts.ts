import type { ProjectBlock, ProjectFact } from "../conversation/contracts.ts";
import { displayValue } from "../conversation/web-presentation.mts";

type ContactPattern = { kind: string; expression: RegExp };
const patterns: ContactPattern[] = [
  { kind: "e-mail", expression: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/giu },
  { kind: "téléphone", expression: /(?<!\d)(?:\+|00)\d{1,3}(?:[ .()-]*\d){7,13}\b/gu },
  { kind: "téléphone", expression: /(?<!\d)(?:\+33|0033|0)[ .()-]*[1-9](?:[ .()-]*\d){8}\b/gu },
  { kind: "lien", expression: /(?:https?:\/\/|www\.)[^\s<>()]+/giu },
  { kind: "identifiant de messagerie", expression: /(?<![\p{L}\p{N}._%+-])@[A-Za-z0-9_][A-Za-z0-9_.-]{1,29}\b/gu },
  {
    kind: "adresse",
    expression: /\b(?:\d{1,5}\s+)?(?:[Rr]ue|[Aa]venue|[Bb]oulevard|[Bb]d|[Pp]lace|[Cc]hemin|[Aa]llée|[Ii]mpasse|[Qq]uai|[Rr]oute)\s+(?:(?:de la|de l['’]|de|du|des|la|le|d['’]|l['’])\s*)?\p{Lu}[\p{L}\p{M}'’-]*/gu,
  },
];

export type ContactLeak = {
  fieldKey: string | "title";
  blockId?: string;
  blockTitle?: boolean;
  inLabel?: boolean;
  kind: string;
  excerpt: string;
};

function excerptAround(text: string, start: number, end: number) {
  const characters = [...text];
  const from = [...text.slice(0, start)].length;
  const to = from + [...text.slice(start, end)].length;
  const left = Math.max(0, from - Math.floor(Math.max(0, 60 - (to - from)) / 2));
  return characters.slice(left, left + 60).join("");
}

function findInText(text: string, fieldKey: ContactLeak["fieldKey"], blockId?: string): ContactLeak[] {
  const matches: { start: number; end: number; kind: string }[] = [];
  for (const { kind, expression } of patterns) {
    expression.lastIndex = 0;
    for (const match of text.matchAll(expression)) {
      const start = match.index;
      const end = start + match[0].length;
      if (!matches.some((item) => start < item.end && item.start < end)) matches.push({ start, end, kind });
    }
  }
  return matches
    .sort((left, right) => left.start - right.start)
    .map(({ start, end, kind }) => ({
      fieldKey,
      ...(blockId ? { blockId } : {}),
      kind,
      excerpt: excerptAround(text, start, end),
    }));
}

export function detectContacts(input: {
  title: string;
  facts: readonly ProjectFact[];
  blocks: readonly ProjectBlock[];
}): ContactLeak[] {
  const leaks = findInText(input.title, "title");
  const blockById = new Map(input.blocks.filter(({ active }) => active).map(({ id }) => [id, id]));
  const checkedLabels = new Set<string>();
  for (const block of input.blocks) {
    if (block.active) {
      leaks.push(...findInText(block.title, "title", block.id).map((leak) => ({ ...leak, blockTitle: true })));
    }
  }
  for (const fact of input.facts) {
    if (fact.status === "conflicted") continue;
    const text = fact.value === null ? "" : displayValue(fact.value);
    if (fact.field.scope === "universal") {
      leaks.push(...findInText(text, fact.field.key));
    } else {
      const blockId = blockById.get(fact.field.blockId);
      if (blockId) {
        leaks.push(...findInText(text, fact.field.key, blockId));
        const labelId = `${blockId}:${fact.field.key}`;
        if (!checkedLabels.has(labelId)) {
          checkedLabels.add(labelId);
          leaks.push(...findInText(fact.field.key, fact.field.key, blockId).map((leak) => ({ ...leak, inLabel: true })));
        }
      }
    }
  }
  return leaks;
}
