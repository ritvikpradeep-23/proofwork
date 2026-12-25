/** The first-run fixes: blank names, no AI key, chats on their own, .zip files, and the AI settings. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { POST as chaserRoute } from "@/app/api/agents/approval-chaser/route";
import { POST as briefRoute } from "@/app/api/agents/brief-builder/route";
import { approvalChaser } from "@/lib/live-agents/approval-chaser";
import { briefBuilder } from "@/lib/live-agents/brief-builder";
import { compatibleClient, llmFromEnv } from "@/lib/live-agents/llm";
import { readUploads, readZip } from "@/lib/live-agents/uploads";

const pub = path.resolve(__dirname, "../public/samples");
const read = (p: string) => readFileSync(path.join(pub, p), "utf8");
const tracker = read("approval-chaser/case-1-daily-run/approvals_tracker.csv");
const chats = read("approval-chaser/case-2-edge-client-said-stop/recent_threads.txt");
const clean = read("brief-builder/case-1-clean-call/kickoff_transcript.txt");
const messy = read("brief-builder/case-2-edge-messy-notes/intern_notes.txt");
const TODAY = "2026-12-18";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const noKeys = () => {
  for (const k of ["ANTHROPIC_API_KEY", "LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL", "DATABASE_URL"]) vi.stubEnv(k, "");
};
const post = (body: unknown) => {
  const text = JSON.stringify(body);
  return new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(text)) },
    body: text,
  });
};

describe("Blank names never stop a run", () => {
  it("Approval Chaser uses the default and says so", async () => {
    const r = await approvalChaser.run({ tracker, today: TODAY, settings: { accountManager: "  " } });
    expect(r.status).not.toBe("rejected");
    expect(r.report).toContain("awaiting approval by Account manager.");
    expect(r.needsHuman[0]).toMatch(/left blank, so this draft uses "Account manager"/);
    expect(r.report).toContain(r.needsHuman[0]!);
  });
  it("Brief Builder does the same", async () => {
    const r = await briefBuilder.run({ notes: clean, today: "2026-12-15", settings: { accountLead: "" } });
    expect(r.status).toBe("needs_input");
    expect(r.report).toContain("awaiting approval by Account manager.");
    expect(r.needsHuman[0]).toMatch(/left blank/);
  });
  it("a blank number setting falls back too, and a real value outside its limits is still refused", async () => {
    const blank = await approvalChaser.run({ tracker, today: TODAY, settings: { maxWords: "" } });
    expect(blank.status).not.toBe("rejected");
    const over = await approvalChaser.run({ tracker, today: TODAY, settings: { accountManager: "x".repeat(61) } });
    expect(over.inputErrors[0]).toMatch(/longer than 60 characters, so shorten it/);
  });
});

describe("Brief Builder without an AI key", () => {
  const run = (notes: string, today = "2026-12-15") => briefBuilder.run({ notes, today, settings: {} });
  it("pulls numbered deliverables, the budget, dates and approvers from the clean call", async () => {
    const r = await run(clean);
    expect(r.report).toMatch(/6 x .*Reels/);
    expect(r.report).toMatch(/10 x static posts/);
    expect(r.report).toContain("₹3.5 lakh");
    expect(r.report).toContain("First drafts: 05 Jan 2027");
    expect(r.report).toContain("Final files: 15 Jan 2027");
    expect(r.meta.summarySource).toBe("template");
  });
  it("marks the sections it can't read as [MISSING]", async () => {
    const r = await run(clean);
    for (const s of ["Objective", "Audience", "Tone"]) expect(r.report).toMatch(new RegExp(`${s}: \\[MISSING`));
  });
  it("never turns 'the usual' or 'not discussed' into a deliverable or a budget", async () => {
    const r = await run(messy, "2026-12-16");
    expect(r.report).toContain("Budget: [MISSING: budget]");
    expect(r.report).toContain("Deliverables: [MISSING: deliverables]");
  });
  it("reads Do, Don't, Always, Never, eight reels and 'X approves'", async () => {
    const r = await run(
      "Do: show the shop front\nDon't: use stock photos\nAlways tag the store\nNever mention rivals\nWe need eight reels by 5 January.\nPriya approves.\nBudget is ₹2 lakh.",
    );
    expect(r.report).toContain("Do: show the shop front");
    expect(r.report).toContain("Don't: use stock photos");
    expect(r.report).toMatch(/Do: Always tag the store/);
    expect(r.report).toMatch(/Don't: mention rivals/);
    expect(r.report).toContain("8 x reels");
    expect(r.report).toContain("05 Jan 2027");
    expect(r.report).toMatch(/Approvals: .*Priya approves/);
    expect(r.report).toContain("₹2 lakh");
  });
  it("leaves hedged lines out", async () => {
    const r = await run("Maybe eight reels? Let's see.\nBudget might be ₹2 lakh.\nWe talked about the shop for a while today.");
    expect(r.report).not.toContain("8 x");
    expect(r.report).toContain("Budget: [MISSING: budget]");
  });
  it("the route answers 200 without a key", async () => {
    noKeys();
    const res = await briefRoute(post({ notes: clean, today: "2026-12-15", settings: {} }));
    expect(res.status).toBe(200);
    expect((await res.json()).report).toMatch(/^Running without AI:/);
  });
});

describe("Errors say what to do", () => {
  it("chats without a tracker", async () => {
    noKeys();
    const res = await chaserRoute(post({ threads: chats, today: TODAY, settings: {} }));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toBe("Upload the tracker .csv too, the chats file is optional.");
  });
  it("one missing column gets the fix, in one sentence of its own", async () => {
    const t = "item_id,client,contact,item,sent_to_client\nX1,A,B,Logo,2026-12-10";
    const r = await approvalChaser.run({ tracker: t, today: TODAY, settings: {} });
    expect(r.inputErrors).toEqual([
      "Your tracker has no `status` column. Add one with values like pending/approved, or download the sample to see the format.",
    ]);
  });
  it("doesn't ask for channel or last_nudge, which are optional", async () => {
    const r = await approvalChaser.run({ tracker: "a,b\n1,2", today: TODAY, settings: {} });
    expect(r.inputErrors[0]).not.toMatch(/channel|last_nudge/);
    const ok = "item_id,client,contact,item,sent_to_client,status\nX1,A,Ravi,Logo,2026-12-10,pending";
    expect((await approvalChaser.run({ tracker: ok, today: TODAY, settings: {} })).status).not.toBe("rejected");
  });
});

describe(".zip uploads", () => {
  const rules = { extensions: [".csv", ".txt"], maxFiles: 2, maxFileBytes: 500_000, maxTotalBytes: 800_000 };
  const zip = (files: Record<string, string>) => zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
  it("opens the tracker and chats from a folder inside, and skips everything else", async () => {
    const z = zip({ "day/tracker.csv": tracker, "day/chats.txt": chats, "day/logo.png": "x", "__MACOSX/day/._tracker.csv": "x" });
    const files = await readUploads([new File([z as BlobPart], "day.zip")], rules);
    expect(files.map((f) => f.name).sort()).toEqual(["chats.txt", "tracker.csv"]);
    const text = files.find((f) => f.name === "tracker.csv")!.text;
    expect((await approvalChaser.run({ tracker: text, today: TODAY, settings: {} })).status).not.toBe("rejected");
  });
  it("refuses a file that unpacks past the limit, however small the .zip", () => {
    const z = zip({ "big.csv": "a".repeat(5_000_000) });
    expect(z.length).toBeLessThan(20_000);
    expect(() => readZip(z, rules)).toThrow(/larger than 500 KB, so/);
  });
  it("refuses a total past the limit", () =>
    expect(() => readZip(zip({ "a.csv": "a".repeat(450_000), "b.csv": "b".repeat(450_000) }), rules)).toThrow(
      /unpacks to more than 800 KB/,
    ));
  it("refuses too many files, and floods of other entries", () => {
    expect(() => readZip(zip({ "a.csv": "1", "b.csv": "1", "c.csv": "1" }), rules)).toThrow(/more than 2/);
    const many = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`${i}.png`, "x"]));
    expect(() => readZip(zip(many), rules)).toThrow(/more than 200 files/);
  });
  it("refuses a .zip inside a .zip", () =>
    expect(() => readZip(zip({ "a.csv": "1", "inner.zip": "x" }), rules)).toThrow(/another \.zip inside/));
  it("refuses an entry that lies about its size", () => {
    const z = zip({ "a.csv": "a".repeat(400_000) });
    const lie = z.slice();
    const view = new DataView(lie.buffer, lie.byteOffset, lie.byteLength);
    for (let i = 0; i < lie.length - 4; i++) {
      if (view.getUint32(i, true) === 0x02014b50) view.setUint32(i + 24, 10, true); // central directory size
      if (view.getUint32(i, true) === 0x04034b50) view.setUint32(i + 22, 10, true);
    }
    // Either refused, or cut to the ten bytes it claimed; never the full 400 KB.
    let got = 0;
    try {
      got = readZip(lie, rules)[0]!.text.length;
    } catch (e) {
      expect((e as Error).message).toMatch(/can't be opened/);
    }
    expect(got).toBeLessThanOrEqual(10);
  });
  it("explains a broken .zip, an empty one, and the wrong kind of file", async () => {
    expect(() => readZip(strToU8("not a zip"), rules)).toThrow(/can't be opened, so/);
    expect(() => readZip(zip({ "a.png": "x" }), rules)).toThrow(/has no \.csv or \.txt file inside, so/);
    await expect(readUploads([new File(["x"], "a.pdf")], rules)).rejects.toThrow(/add a \.csv or \.txt file/);
  });
});

describe("AI settings", () => {
  const gemini = () => {
    noKeys();
    vi.stubEnv("LLM_API_KEY", "secret-key");
    vi.stubEnv("LLM_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai/");
    vi.stubEnv("LLM_MODEL", "gemini-3.8-flash");
  };
  it("health says off without a key", async () => {
    noKeys();
    expect(await health().json()).toEqual({ ai: false, model: null });
    expect(llmFromEnv()).toBeNull();
  });
  it("health gives the model and never the key", async () => {
    gemini();
    const text = await health().text();
    expect(JSON.parse(text)).toEqual({ ai: true, model: "gemini-3.8-flash" });
    expect(text).not.toContain("secret-key");
  });
  it("needs all three settings, and https", () => {
    gemini();
    vi.stubEnv("LLM_MODEL", "");
    expect(llmFromEnv()).toBeNull();
    gemini();
    vi.stubEnv("LLM_BASE_URL", "http://example.com/v1");
    expect(llmFromEnv()).toBeNull();
  });
  it("calls the chat endpoint once, with the key in the header, and unwraps the lines", async () => {
    const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
      async () =>
        Response.json({ choices: [{ finish_reason: "stop", message: { content: '{"lines":["a","b"]}' } }] }),
    );
    vi.stubGlobal("fetch", fetchMock);
    gemini();
    const out = await llmFromEnv()!.complete({ system: "s", user: "u", maxTokens: 100, format: "string-array" });
    expect(JSON.parse(out)).toEqual(["a", "b"]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret-key");
    expect(JSON.parse(String(init.body)).response_format.type).toBe("json_schema");
  });
  it("a refused, cut-off or empty answer is an error, not text", async () => {
    const c = compatibleClient({ key: "k", baseUrl: "https://x.test", model: "m" });
    const ask = () => c.complete({ system: "s", user: "u", maxTokens: 10 });
    vi.stubGlobal("fetch", async () => new Response("the prompt was ...", { status: 429 }));
    await expect(ask()).rejects.toThrow("answered 429");
    vi.stubGlobal("fetch", async () => Response.json({ choices: [{ finish_reason: "length", message: { content: "x" } }] }));
    await expect(ask()).rejects.toThrow("length");
    vi.stubGlobal("fetch", async () => Response.json({ choices: [{ finish_reason: "stop", message: { content: "" } }] }));
    await expect(ask()).rejects.toThrow("nothing");
  });
});
