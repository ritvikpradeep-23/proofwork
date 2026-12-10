import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/match/route";

function req(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/match", {
    method: "POST",
    headers: { "content-type": "application/json", host: "localhost:3000", origin: "http://localhost:3000", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/match without an Anthropic key", () => {
  beforeEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
  });

  it("answers with the word matcher", async () => {
    const res = await POST(req({ text: "typing invoices into tally", niche: "ca" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe("words");
    expect(data.matches[0].id).toBe("invoice-reader");
  });

  it("ignores an unknown team type", async () => {
    const data = await (await POST(req({ text: "screening resumes", niche: "nope" }))).json();
    expect(data.matches[0].id).toBe("resume-screener");
  });

  it("rejects empty, oversized, non-JSON and cross-site requests", async () => {
    expect((await POST(req({ text: "  " }))).status).toBe(400);
    expect((await POST(req({ text: "x".repeat(301) }))).status).toBe(400);
    expect((await POST(req("{not json"))).status).toBe(400);
    expect((await POST(req({ text: "x" }, { "content-type": "text/plain" }))).status).toBe(415);
    expect((await POST(req({ text: "x" }, { origin: "https://evil.example" }))).status).toBe(403);
  });
});
