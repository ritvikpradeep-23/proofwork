import { describe, expect, it } from "vitest";
import { AGENTS, NICHES, PACKS, agentsInNiche, getAgent } from "@/lib/agents";

describe("agents.json", () => {
  it("has 12 niches and 60 agents, five each", () => {
    expect(NICHES).toHaveLength(12);
    expect(AGENTS).toHaveLength(60);
    for (const n of NICHES) expect(agentsInNiche(n.id)).toHaveLength(5);
  });
  it("resolves the three packs, five agents each from one niche", () => {
    expect(PACKS.map((p) => p.name)).toEqual(["Agency pack", "D2C pack", "CA firm pack"]);
    for (const p of PACKS) {
      expect(p.agents).toHaveLength(5);
      expect(new Set(p.agents.map((a) => a.niche)).size).toBe(1);
    }
    expect(getAgent("nope")).toBeUndefined();
  });
});
