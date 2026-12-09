import type { ProjectBlock, ProjectFact } from "../conversation/contracts.ts";
import type { DialogueMessage } from "../conversation/maquette-engine.mts";
import { memorySchema, type LlmDialogue } from "./schema.ts";

export function buildContext(
  facts: readonly ProjectFact[],
  blocks: readonly ProjectBlock[],
  messages: readonly DialogueMessage[],
  memory: LlmDialogue["memory"],
  currentMessage: string,
) {
  const activeBlocks = blocks.filter((block) => block.active);
  const allowed = new Set(activeBlocks.map((block) => block.id));
  return {
    facts: facts.filter((fact) => fact.field.scope === "universal" || allowed.has(fact.field.blockId))
      .map((fact) => ({
        id: fact.id, field: fact.field.scope === "universal"
          ? { scope: "universal", key: fact.field.key }
          : { scope: "specialized", block: fact.field.blockId, key: fact.field.key },
        value: fact.value, status: fact.status,
        source: fact.source.kind === "sheet" ? { kind: "sheet" }
          : { kind: fact.source.kind, messageId: fact.source.messageId },
      })),
    blocks: activeBlocks.map(({ id, type, title }) => ({ id, type, title })),
    messages: messages.slice(-30).map(({ who, text }) => ({ role: who, text })),
    memory: memorySchema.parse(memory),
    currentMessage,
  };
}
export type CompanionContext = ReturnType<typeof buildContext>;
