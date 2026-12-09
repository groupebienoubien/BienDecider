import type { CoreResult, ProjectBlock, ProjectFact, ProjectFieldStatus, ProjectFieldValue, ResponseDisplay } from "./contracts.ts";

export const companionWritingLabel = "Le compagnon écrit…";

export const homeStarters = [
  "J’ai un problème à régler",
  "J’ai une idée à explorer",
  "J’ai déjà un projet précis",
] as const;

// Prefixes the starter without erasing what the visitor already typed; a previous starter is replaced.
export function applyStarter(text: string, starter: string) {
  const previous = homeStarters.find((candidate) => text.startsWith(`${candidate} :`));
  const rest = (previous ? text.slice(previous.length + 2) : text).trimStart();
  return `${starter} : ${rest}`;
}

export function companionUnavailableMessage(reason?: Extract<CoreResult, { status: "engine_unavailable" }>["reason"]) {
  return reason === "turn_limit"
    ? "Cette conversation a atteint la limite de 80 tours du compagnon. Votre fiche reste accessible."
    : "Le compagnon n'a pas pu répondre. Votre message est conservé, vous pouvez le renvoyer.";
}

// Owner-facing labels from maquette/js/engine/model.js (FIELDS[].owner), shared with notes and recap cards.
export const universalLabels = {
  activite: "Votre activité",
  probleme: "Ce qui vous freine",
  utilisateurs: "Qui est concerné",
  objectif: "Ce que vous voulez obtenir",
  actuel: "Comment vous faites aujourd’hui",
  perimetre: "Pour commencer",
  contraintes: "Vos contraintes",
  reussite: "Comment saurez-vous que ça marche",
  exclusions: "Pas pour l’instant",
  hypotheses: "À vérifier ensemble",
};

export const developerLabels = {
  activite: "Contexte de l’entreprise",
  probleme: "Problème à résoudre",
  utilisateurs: "Utilisateurs",
  objectif: "Objectifs métier",
  actuel: "Fonctionnement et outils actuels",
  perimetre: "Périmètre de la première version",
  contraintes: "Contraintes",
  reussite: "Critères de réussite",
  exclusions: "Hors périmètre",
  hypotheses: "Hypothèses et questions ouvertes",
};

export const factStatusLabels: Record<ProjectFieldStatus, string> = {
  confirmed: "Confirmé",
  inferred: "Suggestion",
  to_confirm: "À confirmer",
  unknown: "À préciser",
  conflicted: "À arbitrer",
};

export function displayValue(value: ProjectFieldValue): string {
  if (value === null) return "À préciser";
  if (Array.isArray(value)) return value.map(displayValue).join(" · ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function groupFacts(
  facts: readonly ProjectFact[], blocks?: readonly ProjectBlock[],
): { id: string; label: string; facts: ProjectFact[] }[] {
  if (blocks) {
    return [
      ...groupFacts(facts.filter((fact) => fact.field.scope === "universal")),
      ...blocks.filter((block) => block.active).toSorted((a, b) => a.position - b.position).map((block) => ({
        id: `block:${block.id}`, label: block.title,
        facts: facts.filter((fact) => fact.field.scope === "specialized" && fact.field.blockId === block.id),
      })),
    ];
  }
  const groups = new Map<string, { id: string; label: string; facts: ProjectFact[] }>();
  for (const fact of facts) {
    const { field } = fact;
    const id = field.scope === "universal"
      ? `universal:${field.key}`
      : `specialized:${field.blockId}:${field.key}`;
    let group = groups.get(id);
    if (!group) {
      group = { id, label: field.scope === "universal" ? universalLabels[field.key] : field.key, facts: [] };
      groups.set(id, group);
    }
    group.facts.push(fact);
  }
  return [...groups.values()];
}

// Plain-text recap for the clipboard: one line per rubric, a heading per specialized section.
export function recapText(rows: readonly { section?: string; label: string; values: readonly string[] }[]): string {
  const lines: string[] = [];
  let section: string | undefined;
  for (const row of rows) {
    if (row.section && row.section !== section) lines.push("", row.section);
    section = row.section;
    lines.push(`${row.label} : ${row.values.join(" · ")}`);
  }
  return lines.join("\n").trim();
}

// As in the maquette, only the latest reply's ideas can still be chosen.
export function activeIdeasMessageId(
  messages: readonly { id: string; role: string; display?: ResponseDisplay }[],
): string | null {
  const last = messages.at(-1);
  return last?.role === "assistant" && last.display?.card?.type === "ideas" ? last.id : null;
}

// The last transport is not a consent, account link, or availability probe.
export type ProjectAccess = "guest" | "account";

const accessLabels = {
  guest: { web: "Session invitée Web", access: "Session invitée uniquement. Le canal ne donne aucun droit de compte." },
  account: { web: "Compte Web", access: "Projet rattaché à votre compte. Le canal ne donne aucun droit supplémentaire." },
} as const;

export function channelMetadata(lastChannel: string | null, projectAccess: ProjectAccess = "guest") {
  const { web, access } = accessLabels[projectAccess];
  switch (lastChannel) {
    case "web":
      return { lastExchange: "Web", channelStatus: `${web} · aucun canal externe connecté`, access };
    case "whatsapp":
      return { lastExchange: "WhatsApp (simulé)", channelStatus: "Simulation uniquement · aucun canal externe connecté", access };
    case null:
      return { lastExchange: "Aucun échange", channelStatus: `${web} · aucun canal externe connecté`, access };
    default:
      return { lastExchange: "Canal inconnu", channelStatus: "Statut du canal indisponible", access };
  }
}
