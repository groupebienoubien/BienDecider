import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { ProjectChange, ProjectFact, ProjectMaturity, ResponseDisplay, ResponseNote } from "./contracts.ts";
import maquetteRuntime from "./maquette-runtime.cjs";

export type UniversalFieldKey =
  | "activite"
  | "probleme"
  | "utilisateurs"
  | "objectif"
  | "actuel"
  | "perimetre"
  | "contraintes"
  | "reussite"
  | "exclusions"
  | "hypotheses";

export type DialogueFactStatus = "confirmé" | "déduit" | "à confirmer";
export type DialogueJsonValue =
  | string
  | number
  | boolean
  | null
  | readonly DialogueJsonValue[]
  | { readonly [key: string]: DialogueJsonValue };

export interface DialogueFact {
  id: string;
  readonly value: string;
  status: DialogueFactStatus;
  source: string | null;
  readonly at: string;
}

export interface DialogueMessage {
  readonly id: string;
  readonly who: "user" | "assistant";
  text: string;
  readonly at: string;
  readonly kind?: string;
  readonly notes?: readonly DialogueJsonValue[];
  readonly card?: DialogueJsonValue;
}

export interface DialogueQuickAction {
  readonly label: string;
  readonly send?: string;
  readonly go?: string;
  readonly action?: string;
}

export interface ConversationState {
  readonly conversation: readonly DialogueMessage[];
  readonly facts: Readonly<Record<UniversalFieldKey, readonly DialogueFact[]>>;
  readonly unknown: Readonly<Record<string, boolean>>;
  readonly path: string;
  readonly sector: string;
  readonly topic: string;
  awaiting: DialogueJsonValue;
  pending: string | null;
  readonly asked: Readonly<Record<string, number>>;
  readonly lastField: string;
  readonly ideasOffered: boolean;
  readonly choiceOffered: boolean;
  readonly unknownTries: Readonly<Record<string, number>>;
  readonly approach: string;
  readonly recapAt: string | null;
  quick: DialogueQuickAction[];
  readonly changedAt: string | null;
}

export interface MaturityCheck {
  readonly key: UniversalFieldKey;
  readonly label: string;
  readonly gap: string;
  readonly level: number;
  readonly ok: boolean;
  readonly unknown: boolean;
  readonly unsure: boolean;
}

export interface Maturity {
  readonly level: 0 | 1 | 2;
  readonly label: string;
  readonly checks: readonly MaturityCheck[];
  readonly blockers: readonly string[];
  readonly recapValid: boolean;
  readonly contentReady: boolean;
  readonly missing: readonly string[];
  readonly done: number;
  readonly total: number;
}

export interface DialogueTurn {
  readonly state: ConversationState;
  readonly response: { readonly messageId: string; readonly text: string; readonly display: ResponseDisplay };
  readonly action: string;
  readonly facts: readonly ProjectFact[];
  readonly changes: readonly ProjectChange[];
  readonly maturity: ProjectMaturity;
  readonly summaryValidated: boolean;
  readonly quickActions: readonly {
    readonly id: string;
    readonly label: string;
  }[];
}

export interface MaquetteRuntime {
  create(): ConversationState;
  maturity(state: ConversationState): Maturity;
  title(state: ConversationState): string;
  sectorLabel(state: ConversationState): string | null;
  fieldOwner(key: string): string | undefined;
  fieldRequiresConfirmation(key: string): boolean;
  confirmationChoice(text: string): "confirm" | "reject" | null;
  send(
    state: ConversationState,
    text: string,
  ): Promise<{ readonly state: ConversationState; readonly result: { readonly reply: string; readonly action: string } }>;
  resume(state: ConversationState): { readonly state: ConversationState; readonly text: string | null };
}

const runtime: MaquetteRuntime = maquetteRuntime;
const FIELD_KEYS: readonly UniversalFieldKey[] = [
  "activite",
  "probleme",
  "utilisateurs",
  "objectif",
  "actuel",
  "perimetre",
  "contraintes",
  "reussite",
  "exclusions",
  "hypotheses",
];

function isUniversalFieldKey(value: string): value is UniversalFieldKey {
  return FIELD_KEYS.some((key) => key === value);
}

function snapshot(value: ConversationState): ConversationState {
  return JSON.parse(JSON.stringify(value)) as ConversationState;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function mapStatus(status: DialogueFactStatus): ResponseNote["status"] {
  switch (status) {
    case "confirmé":
      return "confirmed";
    case "déduit":
      return "inferred";
    case "à confirmer":
      return "to_confirm";
  }
}

function sourceFor(state: ConversationState, messageId: string | null): ProjectFact["source"] {
  if (messageId === null) return { kind: "sheet" };
  if (!state.conversation.some((message) => message.id === messageId && message.who === "user")) {
    throw new Error("A project fact must reference its exact source user message.");
  }
  return { kind: "user", messageId };
}

function canonicalFacts(state: ConversationState): ProjectFact[] {
  const facts: ProjectFact[] = [];
  for (const key of FIELD_KEYS) {
    for (const item of state.facts[key]) {
      facts.push({
        id: item.id,
        field: { scope: "universal", key },
        value: item.value,
        status: mapStatus(item.status),
        source: sourceFor(state, item.source),
      });
    }
  }

  for (const [key, accepted] of Object.entries(state.unknown)) {
    if (!accepted) continue;
    const owner = runtime.fieldOwner(key);
    if (!owner || !isUniversalFieldKey(key)) {
      throw new Error("An unknown state must target a known project field.");
    }
    const evidence = state.facts.hypotheses.find((item) =>
      item.value === `${owner} : à préciser`,
    );
    if (!evidence) throw new Error("An accepted unknown must retain its source in the hypotheses field.");
    const source = sourceFor(state, evidence.source);
    facts.push({
      id: `unknown:${key}:${source.messageId}`,
      field: { scope: "universal", key },
      value: null,
      status: "unknown",
      source,
    });
  }

  if (isObject(state.awaiting) && state.awaiting.type === "conflict") {
    const conflict = state.awaiting;
    if (
      typeof conflict.oldId !== "string" ||
      typeof conflict.value !== "string" ||
      typeof conflict.valueKey !== "string" ||
      typeof conflict.source !== "string" ||
      !isUniversalFieldKey(conflict.valueKey)
    ) {
      throw new Error("The pending project conflict is incomplete.");
    }
    facts.push({
      id: `conflict:${conflict.oldId}:${conflict.source}`,
      field: { scope: "universal", key: conflict.valueKey },
      value: conflict.value,
      status: "conflicted",
      source: sourceFor(state, conflict.source),
    });
  }

  return facts;
}

function coreMaturity(level: Maturity["level"]): ProjectMaturity {
  switch (level) {
    case 0:
      return "exploration";
    case 1:
      return "need_clarified";
    case 2:
      return "ready_to_share";
  }
}

function maturityWithUnconfirmedSuggestions(state: ConversationState): Maturity {
  const base = runtime.maturity(snapshot(state));
  const checks = base.checks.map((check) =>
    state.facts[check.key].some((fact) => fact.status === "déduit")
      ? { ...check, ok: false, unsure: true }
      : check,
  );
  const l1 = checks.filter((check) => check.level === 1).every((check) => check.ok) &&
    base.blockers.length === 0;
  const l2ok = checks.every((check) => check.ok);
  const level: Maturity["level"] = l1 && l2ok && base.recapValid ? 2 : l1 ? 1 : 0;
  const levels = ["Exploration", "Besoin clarifié", "Prêt à partager"];
  return {
    ...base,
    checks,
    contentReady: l1 && l2ok,
    done: checks.filter((check) => check.ok).length,
    level,
    label: levels[level],
    missing: checks
      .filter((check) => !check.ok && check.level <= Math.max(level + 1, 1))
      .map((check) => check.label),
  };
}

function suggestionQuickActions(
  state: ConversationState,
): { id: string; label: string }[] {
  return FIELD_KEYS.flatMap((key) =>
    state.facts[key]
      .filter((fact) => fact.status === "déduit")
      .flatMap((fact) => [
        { id: `confirm:${fact.id}`, label: `Confirmer « ${fact.value.slice(0, 40)} »` },
        { id: `reject:${fact.id}`, label: `Rejeter « ${fact.value.slice(0, 40)} »` },
      ]),
  );
}

function findSuggestion(
  state: ConversationState,
  actionId: string,
): { key: UniversalFieldKey; fact: DialogueFact; decision: "confirm" | "reject" } | undefined {
  const separator = actionId.indexOf(":");
  if (separator < 0) return undefined;
  const decision = actionId.slice(0, separator);
  if (decision !== "confirm" && decision !== "reject") return undefined;
  const id = actionId.slice(separator + 1);
  for (const key of FIELD_KEYS) {
    const fact = state.facts[key].find((item) => item.id === id && item.status === "déduit");
    if (fact) return { key, fact, decision };
  }
}

function awaitingConfirmationId(state: ConversationState): string | undefined {
  return isObject(state.awaiting) && state.awaiting.type === "confirm" &&
    typeof state.awaiting.id === "string"
    ? state.awaiting.id
    : undefined;
}

function withholdRecapForUnconfirmedSuggestion(state: ConversationState): boolean {
  if (!isObject(state.awaiting) || state.awaiting.type !== "recap") return false;
  for (const key of FIELD_KEYS) {
    if (!runtime.fieldRequiresConfirmation(key)) continue;
    const fact = state.facts[key].find((item) => item.status === "déduit");
    if (!fact) continue;

    const owner = runtime.fieldOwner(key);
    if (!owner) throw new Error("An inferred fact must refer to a known project field.");
    state.awaiting = null;
    state.quick = [];
    const assistant = state.conversation.at(-1);
    if (!assistant || assistant.who !== "assistant") {
      throw new Error("The dialogue engine did not produce an assistant response.");
    }
    assistant.text = `Avant de valider le récapitulatif, confirmez ou rejetez l’hypothèse « ${fact.value} » pour ${owner.toLocaleLowerCase("fr-FR")}. Est-ce exact ?`;
    return true;
  }
  return false;
}

function preservePendingSuggestions(
  before: ConversationState,
  after: ConversationState,
  resolvedId?: string,
): void {
  for (const key of FIELD_KEYS) {
    for (const previous of before.facts[key]) {
      if (previous.status !== "déduit" || previous.id === resolvedId) continue;
      const current = after.facts[key].find((fact) => fact.id === previous.id);
      if (current?.status === "confirmé") current.status = "déduit";
    }
  }
}

const dialogueNote = z.object({
  label: z.string(),
  value: z.string(),
  status: z.enum(["confirmé", "déduit", "à confirmer"]),
});
const dialogueCard = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("ideas"),
    lead: z.string(),
    intro: z.string(),
    ask: z.string(),
    items: z.array(z.object({
      n: z.number(), title: z.string(), kind: z.string(), why: z.string(), limit: z.string(),
    })),
  }),
  z.object({
    type: z.literal("recap"),
    lead: z.string(),
    intro: z.string(),
    ask: z.string(),
    rows: z.array(z.tuple([z.string(), z.array(z.string())])),
  }),
]);

function responseDisplay(message: DialogueMessage, withCard: boolean): ResponseDisplay {
  const notes = message.notes === undefined ? [] : z.array(dialogueNote).parse(message.notes);
  const card = withCard && message.card !== undefined ? dialogueCard.parse(message.card) : null;
  return {
    notes: notes.map((note) => ({ label: note.label, value: note.value, status: mapStatus(note.status) })),
    card: card?.type === "recap"
      ? { ...card, rows: card.rows.map(([label, values]) => ({ label, values })) }
      : card,
  };
}

function fieldKey(fact: ProjectFact): string {
  return fact.field.scope === "universal"
    ? fact.field.key
    : `${fact.field.blockId}:${fact.field.key}`;
}

function groupByField(facts: readonly ProjectFact[]): Map<string, ProjectFact[]> {
  const groups = new Map<string, ProjectFact[]>();
  for (const fact of facts) {
    const key = fieldKey(fact);
    const group = groups.get(key);
    if (group) group.push(fact);
    else groups.set(key, [fact]);
  }
  return groups;
}

function diffFacts(before: ConversationState, after: ConversationState): ProjectChange[] {
  const previous = new Map(canonicalFacts(before).map((fact) => [fact.id, fact]));
  const current = new Map(canonicalFacts(after).map((fact) => [fact.id, fact]));
  const changes: ProjectChange[] = [];
  const removed = [...previous.values()].filter((fact) => !current.has(fact.id));
  const added = [...current.values()].filter((fact) => !previous.has(fact.id));
  const removedByField = groupByField(removed);
  const addedByField = groupByField(added);
  const replacedIds = new Set<string>();

  for (const [key, oldFacts] of removedByField) {
    const newFacts = addedByField.get(key);
    if (oldFacts.length !== 1 || newFacts?.length !== 1) continue;
    replacedIds.add(oldFacts[0].id);
    replacedIds.add(newFacts[0].id);
    changes.push({
      kind: "replace_fact",
      previousFactId: oldFacts[0].id,
      fact: newFacts[0],
    });
  }

  for (const fact of removed) {
    if (!replacedIds.has(fact.id)) changes.push({ kind: "remove_fact", factId: fact.id });
  }

  for (const [id, fact] of [...current]) {
    const oldFact = previous.get(id);
    if (!oldFact) {
      if (!replacedIds.has(id)) changes.push({ kind: "add_fact", fact });
      continue;
    }
    if (JSON.stringify(oldFact) === JSON.stringify(fact)) continue;

    const replacementId = randomUUID();
    const legacy = Object.values(after.facts)
      .flat()
      .find((item) => item.id === id);
    if (legacy) legacy.id = replacementId;
    const replacement = { ...fact, id: replacementId };
    current.delete(id);
    current.set(replacementId, replacement);
    changes.push({ kind: "replace_fact", previousFactId: id, fact: replacement });
  }

  return changes;
}

export function createConversationState(): ConversationState {
  return snapshot(runtime.create());
}

export function getMaturity(state: ConversationState): Maturity {
  return maturityWithUnconfirmedSuggestions(state);
}

export function getProjectTitle(state: ConversationState): string {
  return runtime.title(state);
}

export function getSectorLabel(state: ConversationState): string | null {
  return runtime.sectorLabel(state);
}

export class InvalidQuickReplyError extends Error {}

export async function sendConversationTurn(
  state: ConversationState,
  input: { readonly kind: "text"; readonly text: string } | {
    readonly kind: "quick_reply";
    readonly actionId: string;
  },
): Promise<DialogueTurn> {
  const suggestion = input.kind === "quick_reply" && state.awaiting === null
    ? findSuggestion(state, input.actionId)
    : undefined;
  const text = suggestion
    ? suggestion.decision === "confirm" ? "Oui" : "Non"
    : input.kind === "text"
      ? input.text
      : state.quick.find((action) => action.send === input.actionId)?.send;
  if (text === undefined) {
    throw new InvalidQuickReplyError("The requested quick reply is not available in the current conversation.");
  }

  const submissionState = suggestion
    ? {
        ...snapshot(state),
        awaiting: { type: "confirm", key: suggestion.key, id: suggestion.fact.id },
      }
    : snapshot(state);
  const { state: next, result } = await runtime.send(submissionState, text);
  const nextState = snapshot(next);
  for (const key of FIELD_KEYS) {
    if (!nextState.unknown[key] || state.unknown[key]) continue;
    const label = `${runtime.fieldOwner(key)} : à préciser`;
    const evidence = nextState.facts.hypotheses.find((fact) => fact.value === label);
    const message = nextState.conversation.at(-2);
    if (evidence && message?.who === "user" && evidence.source !== message.id) {
      evidence.source = message.id;
    }
  }
  const activeConfirmation = suggestion?.fact.id ?? awaitingConfirmationId(state);
  const explicitChoice = suggestion
    ? suggestion.decision
    : activeConfirmation
      ? runtime.confirmationChoice(text)
      : null;
  preservePendingSuggestions(
    state,
    nextState,
    explicitChoice ? activeConfirmation : undefined,
  );
  const recapWithheld = withholdRecapForUnconfirmedSuggestion(nextState);
  const changes = diffFacts(state, nextState);
  const response = nextState.conversation.at(-1);
  if (!response || response.who !== "assistant") {
    throw new Error("The dialogue engine did not produce an assistant response.");
  }
  return {
    state: nextState,
    response: { messageId: response.id, text: response.text, display: responseDisplay(response, !recapWithheld) },
    action: result.action,
    facts: canonicalFacts(nextState),
    changes,
    maturity: coreMaturity(getMaturity(nextState).level),
    summaryValidated: getMaturity(nextState).recapValid,
    quickActions: nextState.quick.flatMap((action) =>
      action.send ? [{ id: action.send, label: action.label }] : [],
    ).concat(nextState.awaiting === null ? suggestionQuickActions(nextState) : []),
  };
}

export function resumeConversation(state: ConversationState): {
  readonly state: ConversationState;
  readonly text: string | null;
} {
  const { state: next, text } = runtime.resume(snapshot(state));
  return { state: snapshot(next), text };
}
