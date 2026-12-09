import { z } from "zod";
import type { ProjectBlock, ProjectFact, ProjectMaturity } from "../conversation/contracts.ts";
import { displayValue, developerLabels } from "../conversation/web-presentation.mts";
import { specializedLabel } from "../companion/apply.ts";

const universalKeys = Object.keys(developerLabels) as (keyof typeof developerLabels)[];
const briefField = z.object({
  key: z.string(),
  label: z.string(),
  items: z.array(z.object({
    value: z.string(),
    status: z.enum(["confirmed", "inferred", "to_confirm", "unknown"]),
  })),
  toClarify: z.boolean(),
});

type BriefField = z.infer<typeof briefField>;

export const projectBriefSchema = z.object({
  title: z.string(),
  sector: z.string().nullable(),
  approach: z.string().nullable(),
  maturity: z.literal("ready_to_share"),
  fields: z.array(briefField),
  blocks: z.array(z.object({ title: z.string(), fields: z.array(briefField) })),
}).strict();
export type ProjectBrief = z.infer<typeof projectBriefSchema>;

export type BriefInput = {
  title: string;
  sector: string | null;
  approach: string | null;
  maturity: ProjectMaturity;
  facts: readonly ProjectFact[];
  blocks: readonly ProjectBlock[];
};

function makeField(key: string, label: string, facts: readonly ProjectFact[]): BriefField {
  const items = facts.flatMap((fact): BriefField["items"] => {
    if (fact.status === "conflicted") throw new Error("Cannot build a brief with unresolved conflicts.");
    return [{ value: displayValue(fact.value), status: fact.status }];
  });
  return {
    key,
    label,
    items,
    toClarify: facts.some(({ status }) => status === "inferred" || status === "to_confirm" || status === "unknown"),
  };
}

export function buildBrief(project: BriefInput): ProjectBrief {
  if (project.maturity !== "ready_to_share") {
    throw new Error("A project must be ready to share before building its publication brief.");
  }
  if (!project.title.trim()) throw new Error("A publication brief requires a title.");

  const activeBlockIds = new Set(project.blocks.filter(({ active }) => active).map(({ id }) => id));
  const facts = project.facts.filter((fact) =>
    fact.field.scope === "universal" || activeBlockIds.has(fact.field.blockId));

  const fields: BriefField[] = universalKeys.map((key) => makeField(
    key,
    developerLabels[key],
    facts.filter((fact) => fact.field.scope === "universal" && fact.field.key === key),
  ));
  const blocks = project.blocks
    .filter(({ active }) => active)
    .toSorted((left, right) => left.position - right.position)
    .map((block) => {
      const blockFacts = facts.filter((fact) =>
        fact.field.scope === "specialized" && fact.field.blockId === block.id);
      const keys = [...new Set(blockFacts.flatMap((fact) =>
        fact.field.scope === "specialized" ? [fact.field.key] : []))];
      return {
        title: block.title,
        fields: keys.map((key) => makeField(
          key,
          specializedLabel(key),
          blockFacts.filter((fact) => fact.field.scope === "specialized" && fact.field.key === key),
        )),
      };
    });

  return projectBriefSchema.parse({
    title: project.title,
    sector: project.sector,
    approach: project.approach,
    maturity: "ready_to_share",
    fields,
    blocks,
  });
}
