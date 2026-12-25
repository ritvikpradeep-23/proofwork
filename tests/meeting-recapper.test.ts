import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/agents/meeting-recapper/route";
import { meetingRecapper, RecapAnswer } from "@/lib/live-agents/meeting-recapper";
import { recapSettingsSpec, RecapSettingsSchema } from "@/lib/live-agents/meeting-recapper/settings";
import type { LlmClient } from "@/lib/live-agents/types";

const dir = path.resolve(__dirname, "../public/samples/meeting-recapper");
const call = readFileSync(path.join(dir, "client_call.txt"), "utf8");
const rough = readFileSync(path.join(dir, "rough_notes.md"), "utf8");
const DAY = "2026-12-15";
const settings = { signOff: "Meera Krishnan" };
type Answer = {
  decisions: { value: string; evidence: string }[];
  actions: { owner: string | null; what: string; due: string | null; evidence: string }[];
  questions: { value: string; evidence: string }[];
};
const ai = (a: Partial<Answer>): LlmClient => ({
  complete: async () => JSON.stringify({ decisions: [], actions: [], questions: [], ...a }),
});
const run = (notes: string, llm?: LlmClient, more: object = {}, callDate = DAY) =>
  meetingRecapper.run({ notes, callDate, settings: { ...settings, ...more } }, { llm });
const mail = (report: string) => report.split("\n").filter((l) => l.startsWith(">")).join("\n");

describe("The sample call without AI", async () => {
  const r = await run(call);
  const f = r.facts!;
  it("starts with the banner and ends as a DRAFT", () => {
    expect(r.report).toMatch(/^Running without AI: /);
    expect(r.report.endsWith("Status: DRAFT - awaiting approval by Meera Krishnan.")).toBe(true);
    expect(r.meta.summarySource).toBe("template");
  });
  it("gives 'I'll' to the person speaking, with the date", () => {
    expect(f.actions.find((a) => a.text.includes("revised calendar"))).toMatchObject({
      owner: "Faisal",
      due: "2026-12-18",
    });
    expect(f.actions.find((a) => a.text.includes("product photos"))).toMatchObject({ owner: "Anjali", due: "2026-12-20" });
  });
  it("asks who owns the item nobody took", () => {
    expect(f.actions.find((a) => a.text.includes("FSSAI"))!.owner).toBeNull();
    expect(r.report).toMatch(/Owner: \[ASK\]: .*FSSAI/);
    expect(r.needsHuman.join(" ")).toMatch(/Ask who owns this.*FSSAI/);
  });
  it("repeats 'by Friday' and flags it, without working out a date", () => {
    const a = f.actions.find((x) => x.text.includes("packaging vendor"))!;
    expect(a).toMatchObject({ owner: "Meera", due: null, dueSaid: "by Friday" });
    expect(r.needsHuman.join(" ")).toMatch(/"by Friday" needs a date/);
  });
  it("lists the two decisions", () => {
    expect(f.decisions.map((d) => d.text).join(" ")).toMatch(/coconut oil range in January.*₹64,000/);
    expect(f.decisions).toHaveLength(2);
  });
  it("puts 'maybe' and 'not sure' under open questions only", () => {
    expect(f.questions.map((q) => q.text).join(" ")).toMatch(/₹80,000 for Pongal.*influencer/);
    expect(f.decisions.map((d) => d.text).join(" ")).not.toMatch(/80,000|influencer/);
  });
});

describe("The rough notes without AI", async () => {
  const f = (await run(rough, undefined, {}, "2026-12-16")).facts!;
  it("reads 'Action: Divya to send ... by 19 Dec'", () =>
    expect(f.actions.find((a) => a.text.includes("logo files"))).toMatchObject({ owner: "Divya", due: "2026-12-19" }));
  it("an action with no name asks for one", () =>
    expect(f.actions.find((a) => a.text.includes("enquiry form"))!.owner).toBeNull());
  it("'not decided' and 'might' never become decisions", () => {
    expect(f.decisions).toHaveLength(1);
    expect(f.decisions[0]!.text).toMatch(/option B/);
    expect(f.questions.map((q) => q.text).join(" ")).toMatch(/500 copies/);
  });
  it("doesn't repeat the owner, and keeps a bullet's topic", async () => {
    const r = await run(rough, undefined, {}, "2026-12-16");
    expect(r.report).toContain("> - Divya: Send the logo files by 19 Dec. (by 19 Dec 2026)");
    expect(r.report).toContain("> - Brochure: client might want 500 copies");
    expect(r.report).not.toContain("- - ");
  });
  it("'will not' isn't a task", () =>
    expect(f.actions.map((a) => a.text).join(" ")).not.toMatch(/print ads/));
});

describe("Tasks worded with needs to, has to and should, without AI", () => {
  const facts = async (line: string) => (await run(`Rahul: Thanks for joining the call today.\n${line}`)).facts!;
  it.each([
    ["Asha: Someone needs to write the product descriptions.", null],
    ["Asha: The logo has to be redone.", null],
    ["Asha: We should update the price list.", null],
    ["Asha: You need to send me the photos.", null],
    ["Asha: I think someone should check the labels.", null],
    ["Asha: Website needs to look better on phones.", null],
    ["Asha: Rahul needs to send the invoice.", "Rahul"],
    ["Asha: Rahul should also call the printer.", "Rahul"],
    ["Asha: I have to book the studio.", "Asha"],
    ["Asha: I still need to send the logo.", "Asha"],
    ["Asha: Then Divya should share the drafts, and I have to approve them.", "Divya"],
    ["- Sajan has to confirm the address", "Sajan"],
  ])("%s -> owner %s", async (line, owner) => {
    const f = await facts(line);
    expect(f.actions).toHaveLength(1);
    expect(f.actions[0]!.owner).toBe(owner);
  });
  it.each([
    "Asha: That should be fine for everyone.",
    "Asha: This should give us more time.",
    "Asha: You should get the email tomorrow.",
    "Asha: We have to wait for the client.",
    "Asha: It has to do with the budget.",
    "Asha: You don't need to send the samples.",
    "Asha: Nobody has to check the old labels.",
    "Asha: Tell us if you need to change the date.",
    "Asha: Who needs to approve the design?",
    "Asha: Should we send the samples?",
    "Asha: We shouldn't send the samples.",
  ])("not a task: %s", async (line) => expect((await facts(line)).actions).toEqual([]));
  it("a hedged one is an open question", async () => {
    const f = await facts("Asha: Maybe we should add a video.");
    expect(f.actions).toEqual([]);
    expect(f.questions).toHaveLength(1);
  });
  it("keeps the date and doesn't repeat the owner", async () => {
    const r = await run("Rahul: Thanks for joining the call today.\nAsha: Rahul needs to send the invoice by 20 December.");
    expect(r.report).toContain("> - Rahul: Send the invoice by 20 December. (by 20 Dec 2026)");
  });
});

describe("Guardrails: a lying AI can't get anything into the recap", () => {
  it("drops a decision whose quote isn't in the notes", async () => {
    const r = await run(call, ai({ decisions: [{ value: "Move to TikTok", evidence: "we agreed to move to TikTok" }] }));
    expect(r.facts!.decisions).toEqual([]);
    expect(r.needsHuman.join(" ")).toMatch(/1 line the AI suggested was removed/);
  });
  it("moves a 'maybe' to open questions, even when the quote leaves the 'maybe' out", async () => {
    const r = await run(call, ai({ decisions: [{ value: "Go up to ₹80,000 for Pongal", evidence: "we go up to ₹80,000 for Pongal" }] }));
    expect(r.facts!.decisions).toEqual([]);
    expect(r.facts!.questions[0]!.text).toMatch(/Maybe we go up/);
  });
  it("replaces an owner the notes don't name", async () => {
    const line = "Someone will need to check the FSSAI number on the new labels.";
    const r = await run(call, ai({ actions: [{ owner: "Anjali", what: "Check the FSSAI number", due: null, evidence: line }] }));
    expect(r.facts!.actions[0]!.owner).toBeNull();
  });
  it("removes a due date the sentence doesn't give", async () => {
    const r = await run(
      call,
      ai({ actions: [{ owner: "Faisal", what: "Send the revised calendar", due: "2026-12-19", evidence: "I'll send the revised calendar by 18 December." }] }),
    );
    expect(r.facts!.actions[0]!.due).toBeNull();
  });
  it("drops a changed amount", async () => {
    const r = await run(call, ai({ decisions: [{ value: "Keep the ad budget at ₹84,000", evidence: "We agreed to keep the ad budget at ₹64,000 until then." }] }));
    expect(r.report).not.toContain("84,000");
  });
  it("won't lose a 'not': the client's own words are used", async () => {
    const notes = "Asha: We agreed we will not run print ads this quarter.\nRavi: Good, that is clear to everyone.";
    const r = await run(notes, ai({ decisions: [{ value: "We will run print ads this quarter", evidence: "We agreed we will not run print ads this quarter." }] }));
    expect(r.facts!.decisions[0]!.text).toMatch(/will not run print ads/);
  });
  it("an honest answer goes through, marked as AI, with no banner", async () => {
    const r = await run(
      call,
      ai({ actions: [{ owner: "Faisal Rahman", what: "Send the revised calendar", due: "2026-12-18", evidence: "I'll send the revised calendar by 18 December." }] }),
    );
    expect(r.facts!.actions[0]!.due).toBe("2026-12-18");
    expect(r.report).toMatch(/^MEETING RECAP - 15 Dec 2026/);
    expect(r.meta.summarySource).toBe("ai");
  });
  it("sends the notes as data with the schema, and a failure is a clean error", async () => {
    const complete = vi.fn<LlmClient["complete"]>(async () => "sorry");
    const r = await run(call, { complete });
    expect(complete.mock.calls[0]![0].schema).toBe(RecapAnswer);
    expect(complete.mock.calls[0]![0].user).toContain("<notes>\n");
    expect(r.inputErrors).toEqual(["The AI couldn't read these notes this time, so try again in a minute."]);
  });
});

describe("Your rules", () => {
  it("tone changes the greeting", async () => {
    expect(mail((await run(call)).report)).toContain("Hi all,");
    expect(mail((await run(call, undefined, { tone: "formal" })).report)).toContain("Dear all,");
  });
  it("the internal list can be turned off, and the quotes still show", async () => {
    const r = await run(call, undefined, { internalList: false });
    expect(r.report).not.toContain("INTERNAL TO-DO LIST");
    expect(r.report).toContain('- Action item: "');
  });
  it("over the word limit, questions go first and are listed; actions stay", async () => {
    const r = await run(call, undefined, { maxWords: 80 });
    expect(mail(r.report)).not.toContain("influencer");
    expect(mail(r.report)).toContain("FSSAI");
    expect(r.needsHuman.join(" ")).toMatch(/Left out of the email/);
  });
  it("a blank sign-off uses the default and says so", async () => {
    const r = await run(call, undefined, { signOff: "" });
    expect(r.report).toContain("awaiting approval by Account manager.");
    expect(r.needsHuman[0]).toMatch(/Sign-off name was left blank/);
  });
  it("the form's fields and defaults match the schema", () => {
    expect(recapSettingsSpec.fields.map((f) => f.key).sort()).toEqual(Object.keys(RecapSettingsSchema.shape).sort());
    expect(RecapSettingsSchema.safeParse(recapSettingsSpec.defaults).success).toBe(true);
  });
  it("an impossible value names the field", async () =>
    expect((await run(call, undefined, { maxWords: 5 })).inputErrors[0]).toMatch(/"Max words in the email"/));
});

describe("Bad input", () => {
  it("empty notes, a missing date and an impossible date", async () => {
    expect((await run("hi")).inputErrors[0]).toMatch(/so paste or upload/);
    expect((await run(call, undefined, {}, "")).inputErrors[0]).toMatch(/so pick it/);
    expect((await run(call, undefined, {}, "2026-02-31")).inputErrors[0]).toMatch(/so pick it/);
  });
  it("notes with nothing in them say so", async () => {
    const r = await run("We chatted about the weather and the match for a while.\nIt was a nice call.");
    expect(r.needsHuman.join(" ")).toMatch(/No decisions or action items were found/);
  });
  it("the route works without a key", async () => {
    for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "DATABASE_URL"]) vi.stubEnv(k, "");
    const body = JSON.stringify({ notes: call, callDate: DAY, settings });
    const headers = { "content-type": "application/json", "content-length": String(Buffer.byteLength(body)) };
    const res = await POST(new Request("http://localhost/x", { method: "POST", headers, body }));
    expect(res.status).toBe(200);
    vi.unstubAllEnvs();
  });
});
