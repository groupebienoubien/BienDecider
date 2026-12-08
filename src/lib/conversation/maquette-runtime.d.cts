import type {
  ConversationState,
  Maturity,
} from "./maquette-engine.mjs";

interface LegacyTurnResult {
  readonly reply: string;
  readonly action: string;
}

declare const runtime: {
  create(): ConversationState;
  maturity(state: ConversationState): Maturity;
  send(
    state: ConversationState,
    text: string,
  ): Promise<{ readonly state: ConversationState; readonly result: LegacyTurnResult }>;
  resume(
    state: ConversationState,
  ): { readonly state: ConversationState; readonly text: string | null };
};

export = runtime;
