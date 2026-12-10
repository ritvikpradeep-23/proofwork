import { describe, expect, it } from "vitest";
import { AGENTS, BENCH, NICHES, agentsInNiche, getAgent } from "@/lib/agents";
import { NICHE_COLOURS } from "@/lib/niche-colours";

describe("agents.json", () => {
  it("has 12 niches and 60 agents, five each", () => {
    expect(NICHES).toHaveLength(12);
    expect(AGENTS).toHaveLength(60);
    for (const n of NICHES) expect(agentsInNiche(n.id)).toHaveLength(5);
  });
  it("gives every niche a coin colour", () => {
    for (const n of NICHES) expect(NICHE_COLOURS[n.id]).toMatch(/^#[0-9A-F]{6}$/i);
  });
  it("resolves the bench", () => {
    expect(BENCH.map((a) => a.id)).toEqual(["report-runner", "cod-confirmer", "approval-chaser", "invoice-reader", "lead-qualifier"]);
    expect(getAgent("nope")).toBeUndefined();
  });
});
