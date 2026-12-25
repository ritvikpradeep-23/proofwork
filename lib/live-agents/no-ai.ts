/** Why a run has no AI: the site has no key, or it has used its runs for the day. */
export type AiOff = "no-key" | "limit";

/** The one line at the top of a draft made without AI. ReportView draws it as a banner. */
export function noAiBanner(pulled: string, full: string, why: AiOff = "no-key"): string {
  return `Running without AI: ${pulled}. ${
    why === "limit" ? `Today's AI runs are used up, so try again tomorrow for ${full}.` : `Add an AI key for ${full}.`
  }`;
}
