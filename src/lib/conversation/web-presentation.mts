import type { ProjectFact, ProjectFieldStatus, ProjectFieldValue, ResponseDisplay } from "./contracts.ts";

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

export function groupFacts(facts: readonly ProjectFact[]) {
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

// As in the maquette, only the latest reply's ideas can still be chosen.
export function activeIdeasMessageId(
  messages: readonly { id: string; role: string; display?: ResponseDisplay }[],
): string | null {
  const last = messages.at(-1);
  return last?.role === "assistant" && last.display?.card?.type === "ideas" ? last.id : null;
}

// The last transport is not a consent, account link, or availability probe.
export function channelMetadata(lastChannel: string | null) {
  switch (lastChannel) {
    case "web":
      return { lastExchange: "Web", channelStatus: "Session invitée Web · aucun canal externe connecté" };
    case "whatsapp":
      return { lastExchange: "WhatsApp (simulé)", channelStatus: "Simulation uniquement · aucun canal externe connecté" };
    case null:
      return { lastExchange: "Aucun échange", channelStatus: "Session invitée Web · aucun canal externe connecté" };
    default:
      return { lastExchange: "Canal inconnu", channelStatus: "Statut du canal indisponible" };
  }
}
