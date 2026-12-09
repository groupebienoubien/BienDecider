import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate, meetsThresholds, report } from "../../../eval/companion.mts";
import type { CompanionTransport } from "../companion/client.ts";

test("the evaluation accepts exactly 90% comprehension only with 100% formal compliance", () => {
  const formal = { passed: 20, total: 20 };
  const comprehension = { passed: 9, total: 10 };
  assert.ok(meetsThresholds({ formal, comprehension }));
  assert.ok(!meetsThresholds({ formal: { ...formal, passed: 19 }, comprehension }));
  assert.ok(!meetsThresholds({ formal, comprehension: { passed: 89, total: 100 } }));
  assert.ok(!meetsThresholds({ formal, comprehension: { passed: 0, total: 0 } }));
});

test("rejected turns and their skipped successors stay in the denominator and retries count in cost", async () => {
  const env = { COMPANION_ENGINE: "llm", ANTHROPIC_API_KEY: "simulation", ANTHROPIC_MODEL: "simulated-model" };
  const provider: CompanionTransport = {
    async create() {
      return {
        content: [{
          type: "text", citations: null,
          text: JSON.stringify({ reply: "Tu veux continuer ?", intent: "ask", operations: [], quickReplies: [] }),
        }],
        model: "simulated-model", stop_reason: "end_turn",
        usage: { input_tokens: 150, output_tokens: 50 },
      };
    },
  };
  const result = await evaluate([{ name: "simulation", steps: [
    { text: "Un projet fictif", checks: [] },
    { text: "Précision fictive", checks: [["La précision est comprise", () => true]] },
  ] }], env, provider);
  assert.deepEqual(result.formal, { passed: 0, total: 2 });
  assert.deepEqual(result.comprehension, { passed: 0, total: 1 });
  assert.equal(result.calls, 2);
  const markdown = report(result, "simulated-model", { input: 2, output: 10 }, "2026-12-09");
  assert.match(markdown, /0\.001600 USD/);
  assert.match(markdown, /non évalué après un tour en échec/);
  assert.match(markdown, /p50 \d+ ms, p95 \d+ ms \(tours tentés : 1\)/);
});
