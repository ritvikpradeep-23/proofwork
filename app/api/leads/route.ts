import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { leads } from "@/lib/db/schema";
import { LeadSchema } from "@/lib/lead-schema";
import { notifyFounders } from "@/lib/notify";
import { clientIp, isRateLimited, RATE_WINDOW_MS } from "@/lib/rate-limit";

const MAX_BODY_BYTES = 10_000;

function json(status: number, body: Record<string, unknown>, headers?: HeadersInit) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null; // e.g. the literal "null" origin
  }
}

/** POST /api/leads: validate, rate-limit, save, then email the founders after responding. */
export async function POST(req: Request) {
  // Same-origin only: browsers always send Origin on a cross-site POST.
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && host && originHost(origin) !== host) {
    return json(403, { ok: false, error: "Not allowed." });
  }

  if (!req.headers.get("content-type")?.includes("application/json")) {
    return json(415, { ok: false, error: "Send JSON." });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, { ok: false, error: "That's too long." });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { ok: false, error: "Couldn't read that request." });
  }

  const db = getDb();
  if (!db && process.env.NODE_ENV === "production") {
    console.error("[leads] DATABASE_URL is not set; lead not saved.");
    return json(500, { ok: false, error: "Something went wrong on our side. Please try again later." });
  }

  try {
    if (await isRateLimited(db, clientIp(req.headers))) {
      return json(
        429,
        { ok: false, error: "Too many tries from this connection. Wait a few minutes and send it again." },
        { "Retry-After": String(RATE_WINDOW_MS / 1000) },
      );
    }
  } catch (err) {
    // A rate-limit hiccup shouldn't lose a real lead.
    console.error("[leads] rate limit check failed:", err);
  }

  const parsed = LeadSchema.safeParse(body);
  if (!parsed.success) {
    const fe = z.flattenError(parsed.error).fieldErrors;
    return json(400, {
      ok: false,
      error: "Please check the highlighted fields.",
      fieldErrors: { email: fe.email?.[0], job: fe.jobDescription?.[0] },
    });
  }
  const lead = parsed.data;

  // Honeypot filled: pretend it worked, store nothing.
  if (lead.company.trim()) return json(201, { ok: true });

  const userAgent = req.headers.get("user-agent")?.slice(0, 500) ?? null;

  if (!db) {
    console.info("[leads] DATABASE_URL not set (dev). Lead:", { ...lead, company: undefined, userAgent });
  } else {
    try {
      await db.insert(leads).values({
        email: lead.email,
        jobDescription: lead.jobDescription,
        pickedAgentIds: lead.pickedAgentIds,
        userAgent,
      });
    } catch (err) {
      console.error("[leads] insert failed:", err);
      return json(500, { ok: false, error: "Something went wrong on our side. Your details are still here: try again in a moment." });
    }
  }

  after(() => notifyFounders(lead, userAgent));
  return json(201, { ok: true });
}
