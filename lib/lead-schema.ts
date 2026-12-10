import "server-only";
import { z } from "zod";
import { AGENTS } from "@/lib/agents";
import { LEAD_EMAIL_MAX, LEAD_JOB_MAX, LEAD_JOB_MIN, LEAD_MAX_PICKS } from "@/lib/lead-rules";

const KNOWN_IDS = new Set(AGENTS.map((a) => a.id));

/** Body of POST /api/leads. Messages match the form's own checks in lib/lead-rules.ts. */
export const LeadSchema = z.object({
  email: z
    .string({ error: "Enter your work email." })
    .trim()
    .min(1, "Enter your work email.")
    .max(LEAD_EMAIL_MAX, "Enter an email address like you@company.in.")
    .pipe(z.email({ error: "Enter an email address like you@company.in." })),
  jobDescription: z
    .string({ error: "Tell us which job to rerun, in a few words." })
    .trim()
    .min(LEAD_JOB_MIN, "Tell us which job to rerun, in a few words.")
    .max(LEAD_JOB_MAX, `Keep it under ${LEAD_JOB_MAX} characters. We'll ask for details later.`),
  pickedAgentIds: z
    .array(z.string().max(64))
    .max(LEAD_MAX_PICKS)
    .optional()
    .default([])
    // Unknown ids are dropped, duplicates removed.
    .transform((ids) => [...new Set(ids)].filter((id) => KNOWN_IDS.has(id))),
  /** Honeypot. People never see it; anything in it means a bot. */
  company: z.string().max(500).optional().default(""),
});

export type LeadInput = z.output<typeof LeadSchema>;
