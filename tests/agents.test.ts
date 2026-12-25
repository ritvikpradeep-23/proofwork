import { describe, expect, it } from "vitest";
import { AGENTS, NICHES, PACKS, agentsInNiche, getAgent } from "@/lib/agents";

describe("agents.json", () => {
  it("has 12 niches and 60 agents, five each", () => {
    expect(NICHES).toHaveLength(12);
    expect(AGENTS).toHaveLength(60);
    for (const n of NICHES) expect(agentsInNiche(n.id)).toHaveLength(5);
  });
  it("has a named pack of five for every business", () => {
    expect(PACKS.map((p) => p.niche.id)).toEqual(NICHES.map((n) => n.id));
    expect(new Set(PACKS.map((p) => p.name)).size).toBe(12);
    for (const p of PACKS) {
      expect(p.agents).toHaveLength(5);
      expect(p.agents.every((a) => a.niche === p.niche.id)).toBe(true);
    }
  });
  it("doesn't find an agent that isn't there", () => {
    expect(getAgent("nope")).toBeUndefined();
  });
});
