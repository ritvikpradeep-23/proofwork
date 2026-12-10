import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

let db: Db | null | undefined;

/**
 * Neon over HTTP in production (one round trip per query, ideal for serverless).
 * Any other Postgres URL (e.g. a local Docker database) uses node-postgres instead.
 * Returns null when DATABASE_URL isn't set.
 */
export function getDb(): Db | null {
  if (db !== undefined) return db;
  const url = process.env.DATABASE_URL;
  if (!url) return (db = null);
  const host = new URL(url).hostname;
  if (host.endsWith(".neon.tech") || process.env.DATABASE_DRIVER === "neon") {
    db = drizzleNeon(neon(url), { schema }) as unknown as Db;
  } else {
    db = drizzlePg(new Pool({ connectionString: url, max: 3 }), { schema }) as unknown as Db;
  }
  return db;
}
