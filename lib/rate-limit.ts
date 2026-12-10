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

// Fallback for local dev without a database. Per-process only.
const memory = new Map<string, number[]>();

function memoryHit(key: string, now: number): boolean {
  const recent = (memory.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    memory.set(key, recent);
    return true;
  }
  recent.push(now);
  memory.set(key, recent);
  return false;
}

/**
 * Records this attempt and says whether the IP is over the limit
 * (RATE_LIMIT submissions per RATE_WINDOW_MS). Counts every POST, valid or not.
 */
export async function isRateLimited(db: Db | null, ip: string): Promise<boolean> {
  const key = hashIp(ip);
  const now = Date.now();
  if (!db) return memoryHit(key, now);

  const since = new Date(now - RATE_WINDOW_MS);
  const [row] = await db
    .select({ n: count() })
    .from(leadAttempts)
    .where(and(eq(leadAttempts.ipHash, key), gt(leadAttempts.createdAt, since)));
  if ((row?.n ?? 0) >= RATE_LIMIT) return true;

  await db.insert(leadAttempts).values({ ipHash: key });
  // Housekeeping now and then: drop attempts older than a day.
  if (Math.random() < 0.05) {
    await db.delete(leadAttempts).where(lt(leadAttempts.createdAt, sql`now() - interval '1 day'`));
  }
  return false;
}
