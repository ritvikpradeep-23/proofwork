/**
 * The tracker format: a CSV approvals tracker (plus optional recent client chats) and the
 * agency's own nudge rules. Decisions (nudge, wait, escalate, skip) are made in code from
 * those rules and from what each client said; the nudges are templates, optionally reworded
 * by Claude and checked before they're used. Nothing is sent.
 */
import type { AgentResult, LlmClient } from "../../types";
import { fillBlankSettings } from "../../blank-settings";
import { InputError } from "../../report-runner/csv";
import { fmtDate } from "../../report-runner/format";
import { decide, readThreads, readTracker, type Decision } from "./decide";
import { buildNudges, type Nudge } from "./draft";
import { ChaserSettingsSchema, chaserSettingsSpec, type ChaserSettings } from "./settings";

export interface TrackerInput {
  tracker: string; // CSV text
  threads?: string; // optional recent chat text
  today: string; // YYYY-MM-DD
  settings: unknown; // validated here
}

export interface TrackerFacts {
  format: "tracker";
  decisions: Decision[];
  nudges: Nudge[];
}

export const TRACKER_LIMITS = { maxFiles: 2, maxFileBytes: 500_000, maxTotalBytes: 800_000, maxRowsPerFile: 500 };

const label: Record<string, string> = { nudge: "nudge", wait: "wait", escalate: "ESCALATE", skip: "skip" };
const ord = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

/** A table cell: a "|" in a client's words would split the row. */
const cell = (v: string | number) => String(v).replace(/\|/g, "/");
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

function render(ds: Decision[], nudges: Nudge[], s: ChaserSettings, needs: string[], today: string): string {
  const count = (a: Decision["action"]) => ds.filter((d) => d.action === a).length;
  const toNudge = count("nudge");
  const summary = [
    `${plural(ds.length, "item")}:`,
    `${toNudge} to nudge${toNudge && nudges.length !== toNudge ? ` (in ${plural(nudges.length, "message")})` : ""},`,
    `${count("wait")} waiting,`,
    `${count("escalate")} to escalate,`,
    `${count("skip")} already done.`,
  ].join(" ");

  const combined = new Map<string, string>();
  for (const n of nudges) if (n.ids.length > 1) for (const id of n.ids.slice(1)) combined.set(id, n.ids[0]!);

  const rows = ds.map((d) => {
    let action = label[d.action]!;
    if (d.action === "nudge")
      action += ` (${ord(d.level)})` + (combined.has(d.item.id) ? ` - combined with ${combined.get(d.item.id)}` : "");
    if (d.action === "escalate" && d.doNotContact) action += " - do not message";
    if (d.deadline) action += ` - deadline ${fmtDate(d.deadline)}, flagged`;
    return `| ${[d.item.id, d.item.client, d.daysPending ?? "-", action, d.reason].map(cell).join(" | ")} |`;
  });

  const nudgeBlocks = nudges.length
    ? nudges.map((n) =>
        [
          // "label:" then "> text" is drawn as a nudge card with its own Copy button.
          `${n.channel} to ${n.to} (${n.client}; ${n.ids.join(", ")}):`,
          ...(n.subject ? [`Subject: ${n.subject}`] : []),
          `> ${n.text}`,
        ].join("\n"),
      )
    : ["None today."];

  const esc = ds
    .filter((d) => d.action === "escalate")
    .map((d) =>
      d.doNotContact
        ? `- ${d.item.id} ${d.item.client} (${d.item.contact}): ${d.reason}${/[".]$/.test(d.reason) ? "" : "."} Suggest a personal call from ${s.accountManager}; automated nudges paused for this client.`
        : `- ${d.item.id} ${d.item.client} (${d.item.contact}): pending ${d.daysPending} days, ${d.reason}. Please follow up personally.`,
    );

  const pending = ds
    .filter((d) => d.action !== "skip")
    .sort((a, b) => a.item.sent.localeCompare(b.item.sent) || a.item.id.localeCompare(b.item.id))
    .map(
      (d, i) =>
        `${i + 1}. ${d.item.id} ${d.item.client} - ${d.item.item} (sent ${fmtDate(d.item.sent)}, ${d.daysPending}d, ${label[d.action]})`,
    );

  return [
    `SUMMARY - Approvals for ${fmtDate(today)}`,
    summary,
    "",
    "DECISIONS",
    "| Item | Client | Days pending | Action | Reason |",
    "|---|---|---|---|---|",
    ...rows,
    "",
    "NUDGE DRAFTS",
    ...nudgeBlocks.flatMap((b) => [b, ""]),
    "ESCALATIONS",
    ...(esc.length ? esc : ["None."]),
    "",
    "DAILY PENDING LIST (oldest first)",
    ...pending,
    "",
    `Needs a human: ${needs.length ? "" : "None"}`,
    ...needs.map((n) => `- ${n}`),
    "",
    `Status: DRAFT - awaiting approval by ${s.accountManager}.`,
  ].join("\n");
}

const LABELS = new Map(chaserSettingsSpec.fields.map((f) => [f.key, f.label]));

/** "Max words per nudge: must be 80 or less", not "maxWords: Too big". */
function settingsError(i: { path: PropertyKey[]; message: string; code: string }): string {
  const key = String(i.path[0] ?? "");
  if (key === "accountManager") return "The account manager's name is longer than 60 characters, so shorten it.";
  const label = (LABELS.get(key) ?? key).replace(/\s*\(.*\)$/, "");
  return `${label}: ${i.code === "too_big" || i.code === "too_small" ? "outside the allowed range" : "not valid"}. Check "Your rules".`;
}

export async function runTracker(
  input: TrackerInput,
  opts: { llm?: LlmClient | null; signal?: AbortSignal } | undefined,
  version: string,
): Promise<AgentResult<TrackerFacts | null>> {
  const started = Date.now();
  const reject = (errors: string[]): AgentResult<TrackerFacts | null> => ({
    status: "rejected",
    report: "",
    facts: null,
    needsHuman: [],
    inputErrors: errors,
    meta: { agentId: "approval-chaser", agentVersion: version, summarySource: "template", ms: Date.now() - started },
  });
  if (typeof input.tracker !== "string" || !input.tracker.trim())
    return reject([
      input.threads?.trim()
        ? "Upload the tracker .csv too, the chats file is optional."
        : "There's no approvals tracker yet, so upload it as a .csv file.",
    ]);
  if (input.tracker.length > TRACKER_LIMITS.maxFileBytes || (input.threads?.length ?? 0) > TRACKER_LIMITS.maxFileBytes)
    return reject(["A file is larger than 500 KB, so export only the open approvals."]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.today ?? "") || Number.isNaN(Date.parse(input.today)))
    return reject(["Today's date is missing or isn't a real date, so pick it under \"Today's date\"."]);

  const filled = fillBlankSettings(chaserSettingsSpec, input.settings);
  const sp = ChaserSettingsSchema.safeParse(filled.values);
  if (!sp.success) return reject(sp.error.issues.map(settingsError));
  const s = sp.data;

  let decisions: Decision[];
  try {
    const items = readTracker(input.tracker, input.today, TRACKER_LIMITS.maxRowsPerFile);
    if (!items.length) return reject(["The tracker has column headings but no rows, so add one row per approval."]);
    const signals = input.threads ? readThreads(input.threads, items, input.today) : [];
    decisions = decide(items, signals, input.today, s);
  } catch (e) {
    if (e instanceof InputError) return reject([e.message]);
    throw e;
  }

  const { nudges, source } = await buildNudges(decisions, s, opts?.llm, opts?.signal);

  const needs: string[] = [...filled.notes];
  for (const d of decisions) {
    if (d.deadline && d.action !== "nudge")
      needs.push(
        `${d.item.id} ${d.item.client}: deadline ${fmtDate(d.deadline)} in the notes ("${d.item.notes}") but the item is on "${d.action}". Decide whether to chase early.`,
      );
    if (d.action === "wait" && d.resumeOn)
      needs.push(`${d.item.id} ${d.item.client}: resume nudging on ${fmtDate(d.resumeOn)}.`);
    if (d.action === "wait" && !d.resumeOn && /asked us to wait/.test(d.reason))
      needs.push(`${d.item.id} ${d.item.client}: client asked to wait but gave no date. Agree a date.`);
    if (d.item.channel === "Other" && d.action === "nudge")
      needs.push(`${d.item.id}: channel unknown, choose how to send this nudge.`);
    if (d.item.contact.startsWith("[MISSING")) needs.push(`${d.item.id}: contact name is missing in the tracker.`);
  }
  const escalations = decisions.filter((d) => d.action === "escalate");
  if (escalations.length)
    needs.push(
      `${escalations.length} escalation${escalations.length > 1 ? "s" : ""} for ${s.accountManager} (see ESCALATIONS).`,
    );

  return {
    status: needs.length ? "needs_input" : "draft",
    report: render(decisions, nudges, s, needs, input.today),
    facts: { format: "tracker", decisions, nudges },
    needsHuman: needs,
    inputErrors: [],
    meta: { agentId: "approval-chaser", agentVersion: version, summarySource: source, ms: Date.now() - started },
  };
}
