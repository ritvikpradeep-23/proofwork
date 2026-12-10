import "server-only";
import { AGENTS } from "@/lib/agents";
import type { LeadInput } from "@/lib/lead-schema";

const names = new Map(AGENTS.map((a) => [a.id, a.name]));

/**
 * Emails the founders about a new lead through Resend's REST API, if RESEND_API_KEY and
 * FOUNDERS_EMAIL are set. Never throws: the lead is already saved, so a failed email is only logged.
 */
export async function notifyFounders(lead: LeadInput, userAgent: string | null): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.FOUNDERS_EMAIL;
  if (!key || !to) return;
  const from = process.env.RESEND_FROM || "Proofwork <onboarding@resend.dev>";
  const agents = lead.pickedAgentIds.map((id) => names.get(id) ?? id);
  const text = [
    `New proof request`,
    ``,
    `Email: ${lead.email}`,
    `Job: ${lead.jobDescription}`,
    `Agents on their list: ${agents.length ? agents.join(", ") : "none"}`,
    `Browser: ${userAgent ?? "unknown"}`,
    `Time: ${new Date().toISOString()}`,
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: to.split(",").map((s) => s.trim()).filter(Boolean),
        reply_to: lead.email,
        subject: `Proof request: ${lead.jobDescription.slice(0, 60)}`,
        text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error(`[leads] Resend email failed: ${res.status} ${await res.text().catch(() => "")}`);
  } catch (err) {
    console.error("[leads] Resend email failed:", err);
  }
}
