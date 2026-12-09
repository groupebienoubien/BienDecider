import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { CoreCommand, EngineMetrics, ProjectBlock, ProjectChange, ProjectFact } from "./contracts.ts";
import {
  createConversationState, InvalidQuickReplyError, sendConversationTurn,
  type ConversationState, type DialogueMessage,
} from "./maquette-engine.mts";
import { encodeDialogue, restoreDialogue } from "./storage.mts";
import { applyOperations, isRecapConfirmation, projectMaturity, responseDisplay, updateMemory } from "../companion/apply.ts";
import { buildContext } from "../companion/context.ts";
import {
  anthropicTransport, configuredModel, EngineUnavailableError, requestCompanion,
  type CompanionEnvironment, type CompanionTransport,
} from "../companion/client.ts";
import { fieldIdentity, guardOperations, styleViolation, textViolation } from "../companion/guardrails.ts";
import { PROMPT_VERSION } from "../companion/prompt.ts";
import { llmDialogueSchema, universalKey, type CompanionOutput, type LlmDialogue } from "../companion/schema.ts";

export { EngineUnavailableError };
type LlmState = LlmDialogue & { conversation: readonly DialogueMessage[] };
type EngineState = ConversationState | LlmState;
export interface EngineOptions {
  env?: CompanionEnvironment;
  transport?: CompanionTransport;
}

export interface EngineCall {
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  callStatus: "ok" | "invalid_output" | "timeout" | "provider";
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

// Decision buttons only concern what this turn added or contested; older points are decided from the sheet.
function turnActions(changes: readonly ProjectChange[], facts: readonly ProjectFact[], summaryValidated: boolean) {
  const current = new Set(changes.flatMap((change) => change.kind === "remove_fact" ? [] : [change.fact.id]));
  const touched = facts.filter((fact) => current.has(fact.id));
  const conflict = touched.find((fact) => fact.status === "conflicted");
  if (conflict) return [
    { id: `keep:${conflict.id}`, label: "Garder la précédente" },
    { id: `replace:${conflict.id}`, label: "Retenir la nouvelle" },
  ];
  const suggestion = touched.find((fact) => fact.status === "inferred" || fact.status === "to_confirm");
  if (!suggestion || summaryValidated) return [];
  return [
    { id: `confirm:${suggestion.id}`, label: `Confirmer « ${String(suggestion.value).slice(0, 40)} »` },
    { id: `reject:${suggestion.id}`, label: `Rejeter « ${String(suggestion.value).slice(0, 40)} »` },
  ];
}

// The pending question of the last companion reply, resumed after a decision taken by button.
function pendingQuestion(messages: readonly DialogueMessage[]) {
  const last = messages.at(-1);
  if (last?.who !== "assistant") return "";
  const reply = last.text.split("\n")[0];
  const end = reply.lastIndexOf("?");
  if (end < 0) return "";
  const start = Math.max(...[".", "!", "…", ":"].map((mark) => reply.lastIndexOf(mark, end))) + 1;
  return reply.slice(start, end + 1).trim();
}

function quickOutput(
  dialogue: LlmDialogue, input: CoreCommand["content"], facts: readonly ProjectFact[],
  messages: readonly DialogueMessage[],
): { text: string; output?: CompanionOutput; preservesContent?: boolean } {
  const pending = dialogue.memory.awaiting.filter((item) => item.kind === "conflict");
  const decisionText = input.kind === "text" && pending.length === 1
    ? input.text.trim().match(/^(?:je (?:garde|retiens|prends|choisis) )?la (nouvelle|pr[ée]c[ée]dente)[.!]?$/iu)?.[1]
    : undefined;
  if (input.kind === "text" && !decisionText) return { text: input.text };
  const actionId = input.kind === "quick_reply" ? input.actionId
    : `${decisionText?.toLowerCase() === "nouvelle" ? "replace" : "keep"}:${pending[0].factId}`;
  const [decision, ...parts] = actionId.split(":");
  const fact = facts.find(({ id }) => id === parts.join(":"));
  // Decisions stay available from the sheet for any fact still awaiting them, not only the last turn's buttons.
  const decidable = fact && (["confirm", "reject"].includes(decision) && ["inferred", "to_confirm"].includes(fact.status) ||
    ["keep", "replace"].includes(decision) && fact.status === "conflicted");
  const action = dialogue.quickActions.find(({ id }) => id === actionId);
  if (!action && !decidable) throw new InvalidQuickReplyError("The requested quick reply is not available in the current conversation.");
  if (action?.id === "validate-recap") return { text: "Je valide le récapitulatif" };
  const question = pendingQuestion(messages);
  const resume = (reply: string) => question ? `${reply} ${question}` : reply;
  const quoted = (value: unknown) => `« ${String(value).replace(/\?/gu, "").slice(0, 80)} »`;
  if (fact && ["confirm", "reject"].includes(decision) && ["inferred", "to_confirm"].includes(fact.status)) {
    const field = fact.field.scope === "universal" ? fact.field
      : { scope: "specialized" as const, block: fact.field.blockId, key: fact.field.key };
    return {
      preservesContent: decision === "confirm",
      text: `${decision === "confirm" ? "Je confirme" : "Je rejette"} : ${String(fact.value)}`,
      output: {
        reply: resume(decision === "confirm" ? `${quoted(fact.value)} est confirmé.` : `J’ai retiré ${quoted(fact.value)}.`),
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
    const kept = candidates.length === 1 ? quoted(candidates[0].value) : "l’information précédente";
    return {
      text: input.kind === "text" ? input.text : decision === "keep"
        ? `Je garde : ${candidates.length === 1 ? String(candidates[0].value) : "l'information précédente"}`
        : `Je remplace par : ${String(fact.value)}`,
      output: {
        reply: resume(decision === "keep" ? `Je garde ${kept}.` : `J’ai remplacé ${kept} par ${quoted(fact.value)}.`),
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
  if (!action) throw new InvalidQuickReplyError("The requested quick reply is not available in the current conversation.");
  return { text: action.label };
}

export async function sendEngineTurn(
  data: unknown, messages: readonly DialogueMessage[], fields: StoredFields,
  blocks: readonly ProjectBlock[], input: CoreCommand["content"], options: EngineOptions = {},
  recordCall?: (call: EngineCall) => void,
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
    const { text, output: decisionOutput, preservesContent = false } = quickOutput(dialogue, input, facts, messages);
    const activeBlockIds = new Set(blocks.filter((block) => block.active).map((block) => block.id));
    const currentFacts = facts.filter((fact) =>
      fact.field.scope === "universal" || activeBlockIds.has(fact.field.blockId));
    const ready = projectMaturity(currentFacts, true) === "ready_to_share" &&
      !styleViolation("", [], undefined, { offered: true, facts: currentFacts, blocks });
    const confirmsRecap = isRecapConfirmation(text) && ready;
    const localOutput: CompanionOutput | undefined = decisionOutput ?? (confirmsRecap ? {
      reply: dialogue.memory.recapOffered || dialogue.memory.summaryValidated
        ? "Votre récapitulatif est validé. Vous pouvez maintenant proposer votre projet à des développeurs depuis votre fiche."
        : "Relisez ce récapitulatif, puis cliquez sur « Valider le récapitulatif » si tout est fidèle.",
      intent: dialogue.memory.recapOffered || dialogue.memory.summaryValidated ? "answer" : "recap",
      operations: [], quickReplies: [],
    } : undefined);
    const user: DialogueMessage = { id: randomUUID(), who: "user", text, at: new Date().toISOString() };
    const context = buildContext(facts, blocks, messages, dialogue.memory, text);
    const transport = localOutput ? undefined : options.transport ?? anthropicTransport(env);
    let feedback: string | undefined;
    let hardRetried = false;
    let styleRetried = false;
    const previousReply = messages.findLast((message) => message.who === "assistant")?.text.split("\n")[0];
    for (let attempt = 0; attempt < 3; attempt++) {
      let output: CompanionOutput;
      if (localOutput) output = localOutput;
      else {
        if (!transport) throw new EngineUnavailableError("configuration");
        const callStarted = Date.now();
        const call = (status: EngineCall["callStatus"], usage = { model, inputTokens: 0, outputTokens: 0 }) => recordCall?.({
          ...usage, promptVersion: PROMPT_VERSION, latencyMs: Date.now() - callStarted, callStatus: status,
        });
        let result: Awaited<ReturnType<typeof requestCompanion>>;
        try {
          result = await requestCompanion(transport, context, model, started + 25_000, feedback);
        } catch (error) {
          if (error instanceof EngineUnavailableError &&
            (error.code === "timeout" || error.code === "provider" || error.code === "invalid_output")) call(error.code);
          throw error;
        }
        call(result.status, { model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens });
        inputTokens += result.inputTokens;
        outputTokens += result.outputTokens;
        actualModel = result.model;
        if (result.status === "invalid_output") {
          if (hardRetried) throw new EngineUnavailableError("invalid_output");
          hardRetried = true;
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
      // Local decision replies are fixed system texts quoting the entrepreneur's own values.
      feedback = localOutput ? undefined : textViolation(output.reply) ?? textViolation(rendered.text) ??
        output.quickReplies.map(textViolation).find(Boolean);
      if (feedback) {
        if (!hardRetried) {
          hardRetried = true;
          log("retry_guardrails");
          continue;
        }
        throw new EngineUnavailableError("guardrails");
      }
      if (!localOutput && !styleRetried) {
        feedback = styleViolation(output.reply, rendered.display.notes.map(({ value }) => value), previousReply, {
          offered: output.intent === "recap", facts: applied.facts, blocks: applied.blocks,
        });
        if (feedback) {
          styleRetried = true;
          log("retry_style");
          continue;
        }
      }
      const changed = applied.changes.length > 0 || applied.blockChanges.length > 0;
      const activeBlocks = new Set(applied.blocks.filter((block) => block.active).map((block) => block.id));
      const activeFacts = applied.facts.filter((fact) =>
        fact.field.scope === "universal" || activeBlocks.has(fact.field.blockId));
      const memory = updateMemory(dialogue.memory, output, text, activeFacts, changed && !preservesContent, applied.conflicts);
      const recapActions = memory.recapOffered && !memory.summaryValidated &&
        projectMaturity(activeFacts, true) === "ready_to_share" &&
        !styleViolation("", [], undefined, { offered: true, facts: activeFacts, blocks: applied.blocks })
        ? [{ id: "validate-recap", label: "Valider le récapitulatif" }] : [];
      const quickActions = recapActions.concat(turnActions(applied.changes, activeFacts, memory.summaryValidated))
        .concat(output.quickReplies.map((label, index) => ({ id: `llm-reply:${dialogue.turns + 1}:${index}`, label })))
        .slice(0, 3);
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
