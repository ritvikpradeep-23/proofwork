/** Public site URL, no trailing slash. Set NEXT_PUBLIC_SITE_URL in Vercel; falls back for local dev. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "http://localhost:3000"
).replace(/\/$/, "");

export const SITE_NAME = "Proofwork";

/**
 * The masthead word. The Tabloid design prints "Proof."; the site keeps the working name
 * until the brand is settled. Change it here and the header, footer and OG images follow.
 */
export const MASTHEAD = "Proofwork";

export const SITE_DESCRIPTION =
  "Small AI agents for Indian startups and agencies. Each one does one job, and proves itself on your own finished work before you pay.";

/** Shown in the footer and on the privacy and terms pages, so it is public. */
export const CONTACT_EMAIL = "ritvikpradeep@gmail.com";
