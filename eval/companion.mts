import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  anthropicTransport, configuredModel, EngineUnavailableError,
  type CompanionEnvironment, type CompanionTransport,
} from "../src/lib/companion/client.ts";
import { textViolation } from "../src/lib/companion/guardrails.ts";
import { PROMPT_VERSION } from "../src/lib/companion/prompt.ts";
import { canonicalStoredFacts, createEngineDialogue, encodeEngineDialogue, sendEngineTurn } from "../src/lib/conversation/engine.mts";
import { scenarios, type Scenario, type Snapshot } from "./companion-cases.mts";

type Score = { passed: number; total: number };
type Result = {
  formal: Score;
  comprehension: Score;
  failures: string[];
  durations: number[];
  calls: number;
  inputTokens: number;
  outputTokens: number;
  models: Set<string>;
};

type StoredField = Parameters<typeof sendEngineTurn>[2][number];
type SerializedField = Omit<StoredField, "createdAt"> & { createdAt: string };
type History = Parameters<typeof sendEngineTurn>[1];
type Rates = { input: number; output: number };

export function meetsThresholds({ formal, comprehension }: Pick<Result, "formal" | "comprehension">) {
  return formal.total > 0 && formal.passed === formal.total
    && comprehension.total > 0 && 10 * comprehension.passed >= 9 * comprehension.total;
}

export async function evaluate(cases: readonly Scenario[], env: CompanionEnvironment, provider: CompanionTransport) {
  const result: Result = {
    formal: { passed: 0, total: 0 }, comprehension: { passed: 0, total: 0 },
    failures: [], durations: [], calls: 0, inputTokens: 0, outputTokens: 0, models: new Set(),
  };
  const transport: CompanionTransport = {
    async create(request, options) {
      result.calls++;
      const response = await provider.create(request, options);
      result.models.add(response.model);
      result.inputTokens += response.usage.input_tokens;
      result.outputTokens += response.usage.output_tokens;
      return response;
    },
  };
  let providerUnavailable = false;
  for (const { name, steps } of cases) {
    let stored = JSON.stringify({ dialogue: createEngineDialogue(env), fields: [], blocks: [], history: [] });
    let previous: Snapshot = {
      reply: "", card: null, quickActions: [], facts: [], blocks: [], messages: [], maturity: "exploration", summaryValidated: false,
    };
    let interrupted = false;
    for (const [index, { text, checks }] of steps.entries()) {
      const step = `${name}, tour ${index + 1}`;
      result.formal.total++;
      result.comprehension.total += checks.length;
      if (providerUnavailable || interrupted) {
        result.failures.push(`${step} : non évalué après un tour en échec (${checks.length} assertion(s) de compréhension).`);
        continue;
      }
      const { dialogue, fields: storedFields, blocks, history }: {
        dialogue: unknown; fields: SerializedField[]; blocks: Snapshot["blocks"]; history: History;
      } = JSON.parse(stored);
      const fields = storedFields.map(({ createdAt, ...field }) => ({ ...field, createdAt: new Date(createdAt) }));
      const start = performance.now();
      let reply: Awaited<ReturnType<typeof sendEngineTurn>>;
      try {
        reply = await sendEngineTurn(dialogue, history, fields, blocks, { kind: "text", text }, { env, transport });
      } catch (error) {
        if (!(error instanceof EngineUnavailableError)) throw error;
        result.failures.push(`${step} : moteur indisponible (${error.code}) ; assertions du tour non satisfaites.`);
        if (["configuration", "provider"].includes(error.code)) providerUnavailable = true;
        interrupted = true;
        continue;
      } finally {
        result.durations.push(performance.now() - start);
      }
      const facts = new Map(canonicalStoredFacts(fields).map((fact) => [fact.id, fact]));
      for (const change of reply.changes) {
        if (change.kind !== "add_fact") facts.delete(change.kind === "remove_fact" ? change.factId : change.previousFactId);
        if (change.kind !== "remove_fact") facts.set(change.fact.id, change.fact);
      }
      const projectBlocks = new Map(blocks.map((block) => [block.id, block]));
      for (const change of reply.blockChanges) {
        if (change.kind === "create_block") projectBlocks.set(change.block.id, change.block);
        else {
          const block = projectBlocks.get(change.blockId);
          if (!block) throw new Error("Le moteur a renvoyé un changement pour un bloc inconnu.");
          projectBlocks.set(block.id, {
            ...block, schemaVersion: block.schemaVersion + 1,
            ...(change.kind === "rename_block" ? { title: change.title } : { active: false }),
          });
        }
      }
      const current: Snapshot = {
        reply: reply.response.text, card: reply.response.display?.card ?? null, quickActions: reply.quickActions,
        facts: [...facts.values()], blocks: [...projectBlocks.values()], messages: reply.state.conversation,
        maturity: reply.maturity, summaryValidated: reply.summaryValidated,
      };
      const violation = textViolation(current.reply);
      if (violation) result.failures.push(`${step} : règle formelle non satisfaite (${violation}).`);
      else result.formal.passed++;
      for (const [label, passes] of checks) {
        if (passes(current, previous)) result.comprehension.passed++;
        else result.failures.push(`${step} : ${label}.`);
      }
      const datesByMessage = new Map(current.messages.map(({ id, at }) => [id, at]));
      stored = JSON.stringify({
        dialogue: encodeEngineDialogue(reply.state), blocks: current.blocks, history: current.messages,
        fields: current.facts.map(({ id, field, value, status, source }): SerializedField => {
          if (source.kind === "sheet") throw new Error("Le banc ne simule que des tours de conversation.");
          const createdAt = datesByMessage.get(source.messageId);
          if (!createdAt) throw new Error("La source d’un fait ne correspond à aucun message de la conversation.");
          return {
            id, key: field.key, blockId: field.scope === "specialized" ? field.blockId : null,
            value, status, source: source.kind, sourceMessageId: source.messageId, createdAt,
          };
        }),
      });
      previous = current;
    }
  }
  return result;
}

function price(model: string, env: CompanionEnvironment): Rates {
  const input = env.EVAL_INPUT_USD_PER_MTOK?.trim();
  const output = env.EVAL_OUTPUT_USD_PER_MTOK?.trim();
  if (!input && !output && model === "claude-sonnet-5-5") return { input: 2, output: 10 };
  if (input && output && [input, output].every((value) => Number.isFinite(Number(value)) && Number(value) > 0)) {
    return { input: Number(input), output: Number(output) };
  }
  throw new Error("Renseignez EVAL_INPUT_USD_PER_MTOK et EVAL_OUTPUT_USD_PER_MTOK pour le modèle évalué.");
}

function percentage({ passed, total }: Score) {
  return `${passed}/${total} (${total ? (100 * passed / total).toFixed(2) : "—"} %)`;
}

function percentile(sorted: readonly number[], p: number) {
  return sorted.length ? `${Math.round(sorted[Math.ceil(p * sorted.length) - 1])} ms` : "non mesurée";
}

export function report(result: Result, model: string, rates: Rates, date: string) {
  const duration = [...result.durations].sort((a, b) => a - b);
  const compatibleModel = [...result.models].every((actual) => actual === model ||
    (actual.startsWith(`${model}-`) && /^\d{8}$/.test(actual.slice(model.length + 1))));
  const estimate = compatibleModel && result.models.size
    ? `${((result.inputTokens * rates.input + result.outputTokens * rates.output) / 1_000_000).toFixed(6)} USD`
    : "non disponible (aucune utilisation compatible renvoyée)";
  return [
    "# Évaluation du compagnon",
    "",
    `- Exécution : ${date}`,
    `- Modèle demandé : ${model} ; reçu : ${[...result.models].join(", ") || "aucun"}`,
    `- Consignes : ${PROMPT_VERSION}`,
    `- Règles formelles (tours) : ${percentage(result.formal)} ; seuil 100 %`,
    `- Compréhension (assertions) : ${percentage(result.comprehension)} ; seuil 90 %`,
    `- Seuils : ${meetsThresholds(result) ? "atteints" : "non atteints"}`,
    `- Latence par tour tenté : p50 ${percentile(duration, .50)}, p95 ${percentile(duration, .95)} (tours tentés : ${duration.length})`,
    `- Appels fournisseur : ${result.calls} ; jetons renvoyés, nouveaux essais compris : ${result.inputTokens} entrée / ${result.outputTokens} sortie`,
    `- Coût estimé sur l’utilisation renvoyée : ${estimate} (${rates.input} / ${rates.output} USD par million de jetons)`,
    "",
    "## Écarts",
    "",
    ...(result.failures.length ? result.failures.map((failure) => `- ${failure}`) : ["Aucun."]),
    "",
  ].join("\n");
}

async function main() {
  const env = { ...process.env, COMPANION_ENGINE: "llm" };
  const model = configuredModel(env);
  const rates = price(model, env);
  const provider = anthropicTransport(env);
  // Optional filters keep targeted runs cheap: `npm run eval:companion -- F coaching`.
  const filters = process.argv.slice(2).map((filter) => filter.toLocaleLowerCase("fr-FR"));
  const picked = filters.length ? scenarios.filter(({ name }) => filters.some((filter) => {
    const label = name.toLocaleLowerCase("fr-FR");
    return filter.length === 1 ? label.startsWith(`${filter} `) : label.includes(filter);
  })) : scenarios;
  if (!picked.length) throw new Error(`Aucun scénario ne correspond à : ${filters.join(", ")}`);
  const result = await evaluate(picked, env, provider);
  const date = new Date().toISOString();
  const markdown = report(result, model, rates, date);
  console.log(markdown);
  if (filters.length) {
    console.log(`Exécution partielle (${picked.length}/${scenarios.length} scénarios) : aucun rapport écrit.`);
  } else {
    const directory = new URL("./reports/", import.meta.url);
    const path = new URL(`companion-${date.replace(/[:.]/g, "-")}.md`, directory);
    await mkdir(directory, { recursive: true });
    await writeFile(path, markdown, { flag: "wx" });
    console.log(`Rapport : ${fileURLToPath(path)}`);
  }
  if (!meetsThresholds(result)) process.exitCode = 1;
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof EngineUnavailableError && error.code === "configuration"
      ? "ANTHROPIC_API_KEY est requise pour lancer le banc."
      : error);
    process.exitCode = 1;
  }
}
