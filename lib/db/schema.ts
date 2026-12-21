import { sql } from "drizzle-orm";
import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** One row per "Book my proof" submission. */
export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    jobDescription: text("job_description").notNull(),
    pickedAgentIds: text("picked_agent_ids")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    userAgent: text("user_agent"),
  },
  (t) => [index("leads_created_at_idx").on(t.createdAt)],
);

/**
 * Requests per IP, for rate limiting across serverless instances. `bucket` says which
 * endpoint: "lead" (the form), "match" (the agent matcher) or "agent" (a live agent run). The
 * last two also have a daily cap on Claude calls.
 * The IP is stored only as a salted SHA-256 hash, and rows older than a day are deleted.
 */
export const leadAttempts = pgTable(
  "lead_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ipHash: text("ip_hash").notNull(),
    bucket: text("bucket").notNull().default("lead"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("lead_attempts_ip_created_idx").on(t.ipHash, t.createdAt),
    index("lead_attempts_bucket_created_idx").on(t.bucket, t.createdAt),
  ],
);

export type NewLead = typeof leads.$inferInsert;
