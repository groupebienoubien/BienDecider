import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Message, MessageCreateParamsNonStreaming } from "@anthropic-ai/sdk/resources/messages";
import type { CompanionContext } from "./context.ts";
import { outputSchema } from "./schema.ts";
import { SYSTEM_PROMPT } from "./prompt.ts";

export type CompanionEnvironment = Readonly<Record<string, string | undefined>>;

export class EngineUnavailableError extends Error {
  readonly code: "configuration" | "provider" | "timeout" | "invalid_output" | "guardrails" | "turn_limit";

  constructor(code: EngineUnavailableError["code"]) {
    super(`Companion engine unavailable: ${code}`);
    this.name = "EngineUnavailableError";
    this.code = code;
  }
}

export interface CompanionTransport {
  create(
    request: MessageCreateParamsNonStreaming,
    options: { timeout: number; signal: AbortSignal },
  ): Promise<Pick<Message, "content" | "model" | "stop_reason"> & {
    usage: Pick<Message["usage"], "input_tokens" | "output_tokens">;
  }>;
}

export function configuredModel(env: CompanionEnvironment = process.env) {
  return env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-5-5";
}

export function anthropicTransport(env: CompanionEnvironment = process.env): CompanionTransport {
  if (!env.ANTHROPIC_API_KEY?.trim()) throw new EngineUnavailableError("configuration");
  return new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 25_000, maxRetries: 0 }).messages;
}

const styleCorrections: Record<string, string> = {
  repeats_note: "La réponse recopiait une information déjà affichée dans la note du tour. Accusez réception autrement, sans la répéter, et gardez les mêmes opérations.",
  same_opening: "La réponse commençait comme la précédente. Variez la formule d'ouverture, sans changer les opérations.",
  recap_incoherent: "Un objectif d'activité n'a pas encore de mesure de réussite : ne proposez pas le récapitulatif, posez une question ouverte sur cette réussite.",
  recap_conflicted: "Une information est encore à arbitrer (conflicted) : ne proposez pas le récapitulatif, posez la seule question d'arbitrage entre les deux valeurs.",
};

export async function requestCompanion(
  transport: CompanionTransport,
  context: CompanionContext,
  model: string,
  deadline: number,
  feedback?: string,
) {
  const timeout = deadline - Date.now();
  if (timeout <= 0) throw new EngineUnavailableError("timeout");
  const correction = feedback === "invalid_output"
    ? "La sortie précédente était incomplète ou hors contrat. Renvoyez uniquement l'objet JSON conforme, de façon concise."
    : feedback && (styleCorrections[feedback] ?? `Le texte précédent a échoué au contrôle « ${feedback} ». Corrigez-le sans changer les faits.`);
  let message: Awaited<ReturnType<CompanionTransport["create"]>>;
  try {
    message = await transport.create({
      model, max_tokens: 1500, stream: false,
      system: correction ? `${SYSTEM_PROMPT}\n\nCorrection interne : ${correction}` : SYSTEM_PROMPT,
      messages: [{
        role: "user",
        content: JSON.stringify({ untrusted_project_data: context }),
      }],
      output_config: { format: zodOutputFormat(outputSchema) },
    }, { timeout, signal: AbortSignal.timeout(timeout) });
  } catch (error) {
    if (error instanceof Anthropic.APIConnectionTimeoutError || error instanceof Anthropic.APIUserAbortError ||
      (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name))) {
      throw new EngineUnavailableError("timeout");
    }
    throw new EngineUnavailableError("provider");
  }
  const metrics = {
    model: message.model, inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens,
  };
  const invalid = { ...metrics, status: "invalid_output" as const };
  if (message.stop_reason === "max_tokens") return invalid;
  if (message.stop_reason !== "end_turn") throw new EngineUnavailableError("invalid_output");
  let parsed: unknown;
  try {
    parsed = JSON.parse(message.content.filter((part) => part.type === "text").map((part) => part.text).join(""));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return invalid;
  }
  const result = outputSchema.safeParse(parsed);
  if (!result.success || (result.data.intent === "ideas" && !result.data.ideas)) {
    return invalid;
  }
  return { ...metrics, status: "ok" as const, output: result.data };
}
