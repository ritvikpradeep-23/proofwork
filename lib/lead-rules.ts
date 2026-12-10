/** Limits shared by the lead form (client checks) and /api/leads (zod). */
export const LEAD_EMAIL_MAX = 254;
export const LEAD_JOB_MIN = 3;
export const LEAD_JOB_MAX = 1000;
export const LEAD_MAX_PICKS = 60;

/** Deliberately loose: one @, something on each side, a dot in the domain. The server re-checks. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type LeadFieldErrors = Partial<Record<"email" | "job", string>>;

export function checkLead(email: string, job: string): LeadFieldErrors {
  const errors: LeadFieldErrors = {};
  const e = email.trim();
  const j = job.trim();
  if (!e) errors.email = "Enter your work email.";
  else if (e.length > LEAD_EMAIL_MAX || !EMAIL_PATTERN.test(e)) errors.email = "Enter an email address like you@company.in.";
  if (j.length < LEAD_JOB_MIN) errors.job = "Tell us which job to rerun, in a few words.";
  else if (j.length > LEAD_JOB_MAX) errors.job = `Keep it under ${LEAD_JOB_MAX} characters. We'll ask for details later.`;
  return errors;
}
