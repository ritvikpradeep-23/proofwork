import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/agents/caption-batcher/route";
import { captionBatcher, toCsv } from "@/lib/live-agents/caption-batcher";
import { bannedIn, checkCaption, hashtagsIn, xLength } from "@/lib/live-agents/caption-batcher/check";
import { readRules, type Row } from "@/lib/live-agents/caption-batcher/input";
import { CaptionSettingsSchema, captionSettingsSpec } from "@/lib/live-agents/caption-batcher/settings";
import type { LlmClient } from "@/lib/live-agents/types";

const dir = path.resolve(__dirname, "../public/samples/caption-batcher");
const calendar = readFileSync(path.join(dir, "content_calendar.csv"), "utf8");
const rulesText = readFileSync(path.join(dir, "brand_rules.txt"), "utf8");
const S = captionSettingsSpec.defaults;
const none = readRules("");
const row = (r: Partial<Row> = {}): Row => ({
  id: 1,
  date: "2027-01-20",
  platform: "Instagram",
  postType: "static",
  topic: "Cold brew launch day",
  notes: "MRP ₹149, 250 ml can",
  ...r,
});
type Asked = { id: number; topic: string; fix_these_problems_from_your_last_try?: string[] }[];
/** A stand-in model: `write` gives the three captions for a row on each try. */
const ai = (write: (id: number, attempt: number) => string[], hashtags: string[] = []) => {
  const tries = new Map<number, number>();
  const complete = vi.fn<LlmClient["complete"]>(async ({ user }) =>
    JSON.stringify({
      rows: (JSON.parse(user) as Asked).map(({ id }) => {
        const n = (tries.get(id) ?? 0) + 1;
        tries.set(id, n);
        return { id, captions: write(id, n), hashtags };
      }),
    }),
  );
  return { complete };
};
const good = (id: number) => [`Slow mornings, take ${"one two three four five six".split(" ")[id - 1]}`, "Coffee first, talk later", "Your cup is waiting"];
const run = (llm?: LlmClient, more: object = {}, csv = calendar, rules = rulesText) =>
  captionBatcher.run({ calendar: csv, rules, settings: { approver: "Meera Krishnan", ...more } }, { llm });

describe("The sample without AI", async () => {
  const r = await run();
  it("gives three labelled templates for all six rows, and no [REWRITE]", () => {
    expect(r.facts!.captions).toHaveLength(6);
    for (const c of r.facts!.captions) for (const o of c.options) expect(o.text).toMatch(/^\[TEMPLATE\] /);
    expect(r.report).not.toContain("[REWRITE]");
  });
  it("has the banner, the required hashtags and the DRAFT line", () => {
    expect(r.report).toMatch(/^Running without AI: /);
    for (const c of r.facts!.captions) expect(c.options[0]!.text).toContain("#ThekkinkaduCoffee #KeralaCoffee");
    expect(r.report.endsWith("Status: DRAFT - awaiting approval by Meera Krishnan.")).toBe(true);
  });
  it("uses a different template for a reel and a carousel", () => {
    const text = (i: number) => r.facts!.captions[i]!.options[0]!.text;
    expect(text(0)).toContain("video");
    expect(text(3)).toContain("Swipe");
  });
});

describe("The sample with AI", () => {
  it("adds required hashtags first, then the AI's, up to the limit", async () => {
    const r = await run(ai(good, ["coldbrew", "#Thrissur", "a1", "b22", "c33"]));
    const tags = hashtagsIn(r.facts!.captions[0]!.options[0]!.text!);
    expect(tags.slice(0, 2)).toEqual(["#ThekkinkaduCoffee", "#KeralaCoffee"]);
    expect(tags).toHaveLength(5);
    expect(r.meta.summarySource).toBe("ai");
    expect(r.status).toBe("draft");
  });
  it("retries only the failed rows, once, telling the AI why", async () => {
    const llm = ai((id, n) => (id === 2 && n === 1 ? ["So cheap", "Coffee first", "Your cup"] : good(id)));
    const r = await run(llm);
    expect(llm.complete).toHaveBeenCalledTimes(2);
    const again = JSON.parse(llm.complete.mock.calls[1]![0].user) as Asked;
    expect(again.map((a) => a.id)).toEqual([2]);
    expect(again[0]!.fix_these_problems_from_your_last_try![0]).toMatch(/banned word "cheap"/);
    expect(r.report).not.toContain("[REWRITE]");
  });
  it("marks a second failure [REWRITE] and never prints the bad text", async () => {
    const llm = ai((id) => (id === 5 ? ["Now 50% off, hurry", "Coffee first", "Your cup"] : good(id)));
    const r = await run(llm);
    expect(llm.complete).toHaveBeenCalledTimes(2);
    expect(r.report).toMatch(/\[REWRITE\] 20 Jan 2027, Instagram static, .*caption: the number 50 isn't in the row/);
    expect(r.report).not.toContain("hurry");
    expect(r.needsHuman.join(" ")).toMatch(/1 text is marked \[REWRITE\]/);
  });
  it("two identical options aren't two options", async () => {
    const r = await run(ai(() => ["Same words", "Same words", "Other words"]));
    expect(r.facts!.captions[0]!.options[1]!.why).toMatch(/repeats/);
  });
  it("an AI that fails is a clean error", async () => {
    const r = await run({ complete: async () => "no" });
    expect(r.inputErrors).toEqual(["The AI couldn't write captions this time, so try again in a minute."]);
  });
  it("splits a long calendar into batches", async () => {
    const csv = ["date,platform,topic", ...Array.from({ length: 20 }, (_, i) => `2027-01-05,LinkedIn,Hiring ${i}`)].join("\n");
    const llm = ai(() => ["We are hiring", "Join the team", "Come work here"]);
    const r = await run(llm, {}, csv, "");
    expect(llm.complete).toHaveBeenCalledTimes(3);
    expect(r.facts!.captions).toHaveLength(20);
  });
});

describe("Checks in code", () => {
  const why = (text: string, r = row(), rules = none, s = S) => checkCaption(text, r, rules, s);
  it("X: 280, counting an emoji as 2", () => {
    expect(xLength("a☕")).toBe(3);
    expect(xLength("👨‍👩‍👧")).toBe(2);
    expect(why("a".repeat(280), row({ platform: "X" }))).toBeNull();
    expect(why("a".repeat(279) + "☕", row({ platform: "X" }))).toMatch(/281 characters and X allows 280/);
  });
  it("Instagram: 2,200 characters and 30 hashtags; LinkedIn: 3,000", () => {
    expect(why("a".repeat(2201))).toMatch(/Instagram allows 2200/);
    expect(why("a".repeat(2201), row({ platform: "LinkedIn" }))).toBeNull();
    expect(why("a".repeat(3001), row({ platform: "LinkedIn" }))).toMatch(/LinkedIn allows 3000/);
    const tags = Array.from({ length: 31 }, (_, i) => `#tag${"x".repeat(i + 1)}`);
    expect(why("Hi " + tags.join(" "), row(), readRules(`Required hashtags: ${tags.join(" ")}`), { ...S, hashtags: 30 })).toMatch(/hashtags and the most is 30/);
  });
  it("banned words: any case, plurals, split by a hyphen, hidden characters, inside hashtags", () => {
    for (const t of ["CHEAP coffee", "Two hipsters", "A game changer", "ch\u200beap", "#CheapCoffee"])
      expect(bannedIn(t, ["cheap", "hipster", "game-changer"])).not.toBeNull();
    expect(bannedIn("A cheapskate", ["cheap"])).toBeNull();
    expect(bannedIn("#startup", ["art"])).toBeNull();
  });
  it("prices, offers and claims only when the row has them", () => {
    expect(why("Now ₹149 for a 250 ml can")).toBeNull();
    expect(why("Now ₹99")).toMatch(/99/);
    expect(why("Get a free can")).toMatch(/price or offer/);
    expect(why("Get a free can", row({ notes: "Free can with every order" }))).toBeNull();
    expect(why("The best coffee in town")).toMatch(/claim/);
    expect(why("Hello #BestCoffee #1")).not.toBeNull();
  });
  it("a missing required hashtag, too many words, and emoji when the brand says no", () => {
    expect(why("Hello", row(), readRules("Required hashtags: #A1b"))).toMatch(/#A1b is missing/);
    expect(why("word ".repeat(41), row(), none, { ...S, length: "short" })).toMatch(/longer than 40 words/);
    expect(why("Hello ☕", row(), readRules("Emoji: no"))).toMatch(/emoji/);
    expect(why("Hello ☕")).toBeNull();
  });
});

describe("Reading the files", () => {
  it("reads the brand rules, lists included", () => {
    const r = readRules("Banned words:\n- cheap\n- hipster\nHashtags: #One two\nEmojis: No\nTone: Warm\nAlways name the founder");
    expect(r).toMatchObject({ banned: ["cheap", "hipster"], required: ["#One", "#two"], emoji: false, tone: "Warm" });
    expect(r.other).toEqual(["Always name the founder"]);
  });
  it("leaves out a platform it has no limits for, and says so", async () => {
    const r = await run(undefined, {}, "date,platform,topic\n2027-01-05,TikTok,Dance\n2027-01-06,ig,Coffee");
    expect(r.facts!.captions).toHaveLength(1);
    expect(r.needsHuman.join(" ")).toMatch(/no limits set up for TikTok/);
  });
  it("an exact repeat of a row is left out, and said so", async () => {
    const r = await run(undefined, {}, "date,platform,topic\n2027-01-05,X,A\n2027-01-05,X,A");
    expect(r.facts!.captions).toHaveLength(1);
    expect(r.needsHuman.join(" ")).toMatch(/1 exact repeat of a row was left out/);
  });
  it("a missing column, a missing calendar and too many rows say what to do", async () => {
    expect((await run(undefined, {}, "date,topic\n2027-01-05,A")).inputErrors[0]).toMatch(/no `platform` column\. Add one/);
    expect((await run(undefined, {}, "")).inputErrors).toEqual(["Upload the calendar .csv too, the brand rules are optional."]);
    const many = ["date,platform,topic", ...Array.from({ length: 41 }, () => "2027-01-05,X,A")].join("\n");
    expect((await run(undefined, {}, many)).inputErrors[0]).toMatch(/limit is 40, so/);
  });
  it("flags a required hashtag that contains a banned word", async () => {
    const r = await run(undefined, {}, calendar, "Banned words: cheap\nRequired hashtags: #NotCheap");
    expect(r.needsHuman.join(" ")).toMatch(/brand rules disagree/);
  });
  it("the CSV can't run a formula in a spreadsheet", () => {
    const csv = toCsv([{ row: row({ topic: "=1+1" }), options: [{ text: 'Say "hi"', why: null }, { text: null, why: "x" }, { text: "@me", why: null }] }]);
    expect(csv).toContain(`"'=1+1"`);
    expect(csv).toContain('"Say ""hi"""');
    expect(csv).toContain(`"'@me"`);
  });
});

describe("Your rules", () => {
  it("asks for the chosen language and call to action", async () => {
    const llm = ai(good);
    await run(llm, { language: "mix", cta: "question" });
    const { system } = llm.complete.mock.calls[0]![0];
    expect(system).toMatch(/Malayalam-English mix/);
    expect(system).toMatch(/End with one question/);
  });
  it("a blank approver uses the default and says so", async () => {
    const r = await run(undefined, { approver: " " });
    expect(r.report).toContain("awaiting approval by Account manager.");
    expect(r.needsHuman[0]).toMatch(/left blank/);
  });
  it("the form's fields and defaults match the schema", () => {
    expect(captionSettingsSpec.fields.map((f) => f.key).sort()).toEqual(Object.keys(CaptionSettingsSchema.shape).sort());
    expect(CaptionSettingsSchema.safeParse(S).success).toBe(true);
  });
  it("the route works without a key and returns the CSV", async () => {
    for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "DATABASE_URL"]) vi.stubEnv(k, "");
    const body = JSON.stringify({ calendar, rules: rulesText, settings: {} });
    const headers = { "content-type": "application/json", "content-length": String(Buffer.byteLength(body)) };
    const res = await POST(new Request("http://localhost/x", { method: "POST", headers, body }));
    expect(res.status).toBe(200);
    expect((await res.json()).csv).toMatch(/^date,platform/);
    vi.unstubAllEnvs();
  });
});
