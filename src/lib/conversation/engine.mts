import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { CoreCommand, EngineMetrics, ProjectBlock, ProjectFact } from "./contracts.ts";
import {
  createConversationState, InvalidQuickReplyError, sendConversationTurn,
  type ConversationState, type DialogueMessage,
} from "./maquette-engine.mts";
import { encodeDialogue, restoreDialogue } from "./storage.mts";
import { applyOperations, projectMaturity, responseDisplay, updateMemory } from "../companion/apply.ts";
import { buildContext } from "../companion/context.ts";
import {
  anthropicTransport, configuredModel, EngineUnavailableError, requestCompanion,
  type CompanionEnvironment, type CompanionTransport,
} from "../companion/client.ts";
import { fieldIdentity, guardOperations, textViolation } from "../companion/guardrails.ts";
import { PROMPT_VERSION } from "../companion/prompt.ts";
import { llmDialogueSchema, universalKey, type CompanionOutput, type LlmDialogue } from "../companion/schema.ts";

export { EngineUnavailableError };
type LlmState = LlmDialogue & { conversation: readonly DialogueMessage[] };
type EngineState = ConversationState | LlmState;
export interface EngineOptions {
  env?: CompanionEnvironment;
  transport?: CompanionTransport;
}

export function conversationEngine(data: unknown): "rules" | "llm" {
  if (data === null) return "rules";
  const parsed = z.object({ engine: z.enum(["rules", "llm"]).optional() }).safeParse(data);
  if (!parsed.success) throw new EngineUnavailableError("configuration");
  return parsed.data.engine ?? "rules";
}

export function configuredEngine(env: CompanionEnvironment = process.env): "rules" | "llm" {
  return env.COMPANION_ENGINE === "llm" ? "llm" : "rules";
}

export function createEngineDialogue(env: CompanionEnvironment = process.env) {
  const engine = env.COMPANION_ENGINE ?? "rules";
  if (engine === "rules") return { ...encodeDialogue(createConversationState()), engine: "rules" as const };
  if (engine !== "llm" || !env.ANTHROPIC_API_KEY?.trim()) throw new EngineUnavailableError("configuration");
  return llmDialogueSchema.parse({
    engine: "llm", promptVersion: PROMPT_VERSION, turns: 0, quickActions: [],
    memory: {
      asked: {}, unknownTries: {}, ideasOffered: false, recapOffered: false,
      pending: null, summaryValidated: false,
      awaiting: [],
    },
  });
}

export function encodeEngineDialogue(state: EngineState) {
  return "engine" in state
    ? llmDialogueSchema.parse(state)
    : { ...encodeDialogue(state), engine: "rules" as const };
}

type StoredFields = readonly (Parameters<typeof restoreDialogue>[2][number] & { source: "user" | "ai" | "sheet" })[];
export function canonicalStoredFacts(fields: StoredFields): ProjectFact[] {
  return fields.map((row) => ({
    id: row.id,
    field: row.blockId === null
      ? { scope: "universal", key: universalKey.parse(row.key) }
      : { scope: "specialized", blockId: row.blockId, key: row.key },
    value: z.json().parse(row.value), status: row.status,
    source: row.source === "sheet" ? { kind: "sheet" } : messageSource(row.source, row.sourceMessageId),
  }));
}

function messageSource(kind: "user" | "ai", messageId: string | null): ProjectFact["source"] {
  if (!messageId) throw new Error("A conversation fact has no source message.");
  return { kind, messageId };
}

function quickOutput(
  dialogue: LlmDialogue, input: CoreCommand["content"], facts: readonly ProjectFact[],
): { text: string; output?: CompanionOutput } {
  const pending = dialogue.memory.awaiting.filter((item) => item.kind === "conflict");
  const decisionText = input.kind === "text" && pending.length === 1
    ? input.text.trim().match(/^(?:je (?:garde|retiens|prends|choisis) )?la (nouvelle|pr[ée]c[ée]dente)[.!]?$/iu)?.[1]
    : undefined;
  if (input.kind === "text" && !decisionText) return { text: input.text };
  const actionId = input.kind === "quick_reply" ? input.actionId
    : `${decisionText?.toLowerCase() === "nouvelle" ? "replace" : "keep"}:${pending[0].factId}`;
  const action = dialogue.quickActions.find(({ id }) => id === actionId);
  if (!action) throw new InvalidQuickReplyError("The requested quick reply is not available in the current conversation.");
  const [decision, ...parts] = actionId.split(":");
  const fact = facts.find(({ id }) => id === parts.join(":"));
  if (fact && ["confirm", "reject"].includes(decision) && ["inferred", "to_confirm"].includes(fact.status)) {
    const field = fact.field.scope === "universal" ? fact.field
      : { scope: "specialized" as const, block: fact.field.blockId, key: fact.field.key };
    return {
      text: `${decision === "confirm" ? "Je confirme" : "Je rejette"} : ${String(fact.value)}`,
      output: {
        reply: decision === "confirm" ? "Cette information est confirmée." : "Cette suggestion a été retirée.",
        intent: "answer", quickReplies: [],
        operations: [
          { op: "retire_fact", factId: fact.id },
          ...(decision === "confirm" ? [{
            op: "set_fact" as const, field, value: String(fact.value), status: "confirmed" as const,
          }] : []),
        ],
      },
    };
  }
  if (fact?.status === "conflicted" && ["keep", "replace"].includes(decision)) {
    const link = pending.find(({ factId }) => factId === fact.id);
    const candidates = facts.filter((item) => item.status === "confirmed" &&
      (link?.previousFactId ? item.id === link.previousFactId : fieldIdentity(item.field) === fieldIdentity(fact.field)));
    if (decision === "replace" && candidates.length !== 1) {
      throw new InvalidQuickReplyError("The contested fact is no longer unambiguous.");
    }
    const field = fact.field.scope === "universal" ? fact.field
      : { scope: "specialized" as const, block: fact.field.blockId, key: fact.field.key };
    return {
      text: input.kind === "text" ? input.text : decision === "keep"
        ? "Je garde l'information précédente." : `Je remplace par : ${String(fact.value)}`,
      output: {
        reply: decision === "keep" ? "L'information précédente est conservée." : "L'information précédente a été remplacée.",
        intent: "answer", quickReplies: [],
        operations: [
          { op: "retire_fact", factId: fact.id },
          ...(decision === "replace" ? [
            { op: "retire_fact" as const, factId: candidates[0].id },
            { op: "set_fact" as const, field, value: String(fact.value), status: "confirmed" as const },
          ] : []),
        ],
      },
    };
  }
  return { text: action.label };
}

export async function sendEngineTurn(
  data: unknown, messages: readonly DialogueMessage[], fields: StoredFields,
  blocks: readonly ProjectBlock[], input: CoreCommand["content"], options: EngineOptions = {},
) {
  if (conversationEngine(data) === "rules") {
    const turn = await sendConversationTurn(restoreDialogue(data, messages, fields), input);
    return { ...turn, state: turn.state, blockChanges: [], engineMetrics: undefined };
  }
  const started = Date.now();
  const turnId = randomUUID();
  const env = options.env ?? process.env;
  const model = configuredModel(env);
  let inputTokens = 0;
  let outputTokens = 0;
  let actualModel = model;
  const log = (status: string) => console.info("Companion turn", {
    turnId, model: actualModel, inputTokens, outputTokens, latencyMs: Date.now() - started, status,
  });
  try {
    const parsed = llmDialogueSchema.safeParse(data);
    if (!parsed.success) throw new EngineUnavailableError("configuration");
    const dialogue = parsed.data;
    if (dialogue.turns >= 80) throw new EngineUnavailableError("turn_limit");
    const facts = canonicalStoredFacts(fields);
    const { text, output: localOutput } = quickOutput(dialogue, input, facts);
    const user: DialogueMessage = { id: randomUUID(), who: "user", text, at: new Date().toISOString() };
    const context = buildContext(facts, blocks, messages, dialogue.memory, text);
    const transport = localOutput ? undefined : options.transport ?? anthropicTransport(env);
    let feedback: string | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      let output: CompanionOutput;
      if (localOutput) output = localOutput;
      else {
        if (!transport) throw new EngineUnavailableError("configuration");
        const result = await requestCompanion(transport, context, model, started + 25_000, feedback);
        inputTokens += result.inputTokens;
        outputTokens += result.outputTokens;
        actualModel = result.model;
        if (result.status === "invalid_output") {
          if (attempt !== 0) throw new EngineUnavailableError("invalid_output");
          feedback = "invalid_output";
          log("retry_invalid_output");
          continue;
        }
        output = result.output;
      }
      const operations = localOutput ? output.operations : guardOperations(output.operations, facts, blocks, text,
        () => log("ignored_operation"));
      const applied = applyOperations(operations, facts, blocks, user.id);
      const rendered = responseDisplay(output, applied.facts, applied.blocks, applied.changes);
      feedback = textViolation(output.reply) ?? textViolation(rendered.text) ??
        output.quickReplies.map(textViolation).find(Boolean);
      if (feedback) {
        if (attempt === 0 && !localOutput) {
          log("retry_guardrails");
          continue;
        }
        throw new EngineUnavailableError("guardrails");
      }
      const changed = applied.changes.length > 0 || applied.blockChanges.length > 0;
      const activeBlocks = new Set(applied.blocks.filter((block) => block.active).map((block) => block.id));
      const activeFacts = applied.facts.filter((fact) =>
        fact.field.scope === "universal" || activeBlocks.has(fact.field.blockId));
      const memory = updateMemory(dialogue.memory, output, text, activeFacts, changed, applied.conflicts);
      const decisions = activeFacts.flatMap((fact) => {
        if (fact.status === "inferred" || fact.status === "to_confirm") return [
          { id: `confirm:${fact.id}`, label: `Confirmer « ${String(fact.value).slice(0, 40)} »` },
          { id: `reject:${fact.id}`, label: `Rejeter « ${String(fact.value).slice(0, 40)} »` },
        ];
        if (fact.status === "conflicted") return [
          { id: `keep:${fact.id}`, label: "Garder la précédente" },
          { id: `replace:${fact.id}`, label: "Retenir la nouvelle" },
        ];
        return [];
      });
      const quickActions = decisions.concat(output.quickReplies.map((label, index) => ({
        id: `llm-reply:${dialogue.turns + 1}:${index}`, label,
      })));
      const assistant: DialogueMessage = {
        id: randomUUID(), who: "assistant", text: rendered.text, at: new Date().toISOString(),
      };
      const state: LlmState = {
        engine: "llm", promptVersion: PROMPT_VERSION, turns: dialogue.turns + 1,
        memory, quickActions, conversation: [...messages, user, assistant],
      };
      const engineMetrics: EngineMetrics = {
        promptVersion: PROMPT_VERSION, model: actualModel, inputTokens, outputTokens, latencyMs: Date.now() - started,
      };
      log("processed");
      return {
        state, response: { messageId: assistant.id, text: assistant.text, display: rendered.display },
        changes: applied.changes, blockChanges: applied.blockChanges, engineMetrics,
        maturity: projectMaturity(activeFacts, memory.summaryValidated),
        summaryValidated: memory.summaryValidated, quickActions,
      };
    }
    throw new EngineUnavailableError("guardrails");
  } catch (error) {
    if (error instanceof EngineUnavailableError) log(error.code);
    throw error;
  }
}
