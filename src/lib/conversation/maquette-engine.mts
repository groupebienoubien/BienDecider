import { createRequire } from "node:module";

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
  readonly id: string;
  readonly value: string;
  readonly status: DialogueFactStatus;
  readonly source: string | null;
  readonly at: string;
}

export interface DialogueMessage {
  readonly id: string;
  readonly who: "user" | "assistant";
  readonly text: string;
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
  readonly awaiting: DialogueJsonValue;
  readonly pending: string | null;
  readonly asked: Readonly<Record<string, number>>;
  readonly lastField: string;
  readonly ideasOffered: boolean;
  readonly choiceOffered: boolean;
  readonly unknownTries: Readonly<Record<string, number>>;
  readonly approach: string;
  readonly recapAt: string | null;
  readonly quick: readonly DialogueQuickAction[];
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
  readonly reply: string;
  readonly action: string;
  readonly maturity: Maturity;
  readonly quickActions: readonly {
    readonly id: string;
    readonly label: string;
  }[];
}

const require = createRequire(import.meta.url);
const runtime = require("./maquette-runtime.cjs");

function snapshot(value: ConversationState): ConversationState {
  return JSON.parse(JSON.stringify(value)) as ConversationState;
}

export function createConversationState(): ConversationState {
  return snapshot(runtime.create());
}

export function getMaturity(state: ConversationState): Maturity {
  return runtime.maturity(snapshot(state));
}

export async function sendConversationTurn(
  state: ConversationState,
  input: { readonly kind: "text"; readonly text: string } | {
    readonly kind: "quick_reply";
    readonly actionId: string;
  },
): Promise<DialogueTurn> {
  const text = input.kind === "text"
    ? input.text
    : state.quick.find((action) => action.send === input.actionId)?.send;
  if (text === undefined) {
    throw new Error("The requested quick reply is not available in the current conversation.");
  }

  const { state: next, result } = await runtime.send(snapshot(state), text);
  const nextState = snapshot(next);
  return {
    state: nextState,
    reply: result.reply,
    action: result.action,
    maturity: runtime.maturity(nextState),
    quickActions: nextState.quick.flatMap((action) =>
      action.send ? [{ id: action.send, label: action.label }] : [],
    ),
  };
}

export function resumeConversation(state: ConversationState): {
  readonly state: ConversationState;
  readonly text: string | null;
} {
  const { state: next, text } = runtime.resume(snapshot(state));
  return { state: snapshot(next), text };
}
