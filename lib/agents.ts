import "server-only";
import { z } from "zod";
import raw from "@/data/agents.json";
import { NICHE_COLOURS } from "@/lib/niche-colours";

/*
 * data/agents.json, validated with zod when the site is built. If the file is wrong
 * (missing field, duplicate id, agent pointing at an unknown niche, niche with no colour),
 * `next build` fails with the zod error instead of shipping a broken catalogue.
 * Server-only so zod and the raw JSON stay out of the browser bundle; client components
 * get the (already validated) data as props.
 */

const NicheSchema = z.object({
  id: z.string().regex(/^[a-z]+$/, "niche id: lowercase letters only"),
  name: z.string().min(1),
  short: z.string().min(1),
});

const AgentSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "agent id: kebab-case"),
  niche: z.string(),
  name: z.string().min(1),
  job: z.string().min(1),
  in: z.string().min(1),
  out: z.string().min(1),
  proof: z.string().min(1),
  hrs: z.number().positive().max(40),
});

const DataSchema = z
  .object({ niches: z.array(NicheSchema).min(1), agents: z.array(AgentSchema).min(1) })
  .superRefine((d, ctx) => {
    const nicheIds = new Set<string>();
    for (const n of d.niches) {
      if (nicheIds.has(n.id)) ctx.addIssue({ code: "custom", message: `Duplicate niche id "${n.id}"` });
      nicheIds.add(n.id);
      if (!(n.id in NICHE_COLOURS)) ctx.addIssue({ code: "custom", message: `Niche "${n.id}" has no colour in lib/niche-colours.ts` });
    }
    const agentIds = new Set<string>();
    for (const a of d.agents) {
      if (agentIds.has(a.id)) ctx.addIssue({ code: "custom", message: `Duplicate agent id "${a.id}"` });
      agentIds.add(a.id);
      if (!nicheIds.has(a.niche)) ctx.addIssue({ code: "custom", message: `Agent "${a.id}" uses unknown niche "${a.niche}"` });
    }
    for (const id of BENCH_IDS) {
      if (!agentIds.has(id)) ctx.addIssue({ code: "custom", message: `Bench agent "${id}" is not in agents.json` });
    }
  });

export type Niche = z.infer<typeof NicheSchema>;
export type Agent = z.infer<typeof AgentSchema>;

/** The five agents on "the bench", in the design's order. */
export const BENCH_IDS = ["report-runner", "cod-confirmer", "approval-chaser", "invoice-reader", "lead-qualifier"] as const;

const parsed = DataSchema.safeParse(raw);
if (!parsed.success) {
  throw new Error(`data/agents.json is invalid:\n${z.prettifyError(parsed.error)}`);
}

export const NICHES: readonly Niche[] = parsed.data.niches;
export const AGENTS: readonly Agent[] = parsed.data.agents;

const byId = new Map(AGENTS.map((a) => [a.id, a]));
const nicheById = new Map(NICHES.map((n) => [n.id, n]));

export function getAgent(id: string): Agent | undefined {
  return byId.get(id);
}

export function getNiche(id: string): Niche {
  const n = nicheById.get(id);
  if (!n) throw new Error(`Unknown niche "${id}"`);
  return n;
}

export const BENCH: readonly Agent[] = BENCH_IDS.map((id) => byId.get(id)!);

export function agentsInNiche(nicheId: string): Agent[] {
  return AGENTS.filter((a) => a.niche === nicheId);
}
