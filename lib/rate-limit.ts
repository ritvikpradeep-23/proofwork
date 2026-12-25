import "server-only";
import { createHash } from "node:crypto";
import { and, count, eq, gt, lt, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { leadAttempts } from "@/lib/db/schema";

export const RATE_LIMIT = 5;
export const RATE_WINDOW_MS = 10 * 60 * 1000;

/** Salted hash so raw IPs are never stored. Set IP_HASH_SALT in production. */
export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT || "proofwork-dev-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 40);
}

/** First address in x-forwarded-for (set by Vercel), else x-real-ip. */
export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return headers.get("x-real-ip")?.trim() || "unknown";
}

export type Limit = {
  /** Which endpoint the attempt is for. Each bucket is counted separately. "agent" is a Report Runner run, "chaser" an Approval Chaser run, "brief" a Brief Builder run, "recap" a Meeting Recapper run, "captions" a Caption Batcher run. */
  bucket: "lead" | "match" | "agent" | "chaser" | "brief" | "recap" | "captions";
  /** Attempts allowed per IP in the window. */
  limit: number;
  windowMs: number;
};

export const LEAD_LIMIT: Limit = { bucket: "lead", limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS };

// Fallback for local dev without a database. Per-process only.
const memory = new Map<string, number[]>();

function memoryHit(key: string, now: number, { limit, windowMs }: Limit): boolean {
  const recent = (memory.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    memory.set(key, recent);
    return true;
  }
  recent.push(now);
  memory.set(key, recent);
  return false;
}

/**
 * Records this attempt and says whether the IP is over its limit for the bucket.
 * Counts every POST, valid or not.
 */
export async function isRateLimited(db: Db | null, ip: string, rule: Limit = LEAD_LIMIT): Promise<boolean> {
  const key = hashIp(ip);
  const now = Date.now();
  if (!db) return memoryHit(`${rule.bucket}:${key}`, now, rule);

  const since = new Date(now - rule.windowMs);
  const [row] = await db
    .select({ n: count() })
    .from(leadAttempts)
    .where(and(eq(leadAttempts.bucket, rule.bucket), eq(leadAttempts.ipHash, key), gt(leadAttempts.createdAt, since)));
  if ((row?.n ?? 0) >= rule.limit) return true;

  await db.insert(leadAttempts).values({ ipHash: key, bucket: rule.bucket });
  // Housekeeping now and then: drop attempts older than a day.
  if (Math.random() < 0.05) {
    await db.delete(leadAttempts).where(lt(leadAttempts.createdAt, sql`now() - interval '1 day'`));
  }
  return false;
}

const memoryDaily = new Map<string, number[]>();

/** Attempts in a bucket from every IP over the last 24 hours (this one included). */
export async function attemptsToday(db: Db | null, bucket: Limit["bucket"]): Promise<number> {
  const now = Date.now();
  if (!db) {
    const recent = (memoryDaily.get(bucket) ?? []).filter((t) => now - t < 86_400_000);
    recent.push(now);
    memoryDaily.set(bucket, recent);
    return recent.length;
  }
  const [row] = await db
    .select({ n: count() })
    .from(leadAttempts)
    .where(and(eq(leadAttempts.bucket, bucket), gt(leadAttempts.createdAt, new Date(now - 86_400_000))));
  return row?.n ?? 0;
}
