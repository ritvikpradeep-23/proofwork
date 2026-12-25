/**
 * Builds the morning draft from the computed facts. Plain text in the same shape as Report Runner's:
 * a SUMMARY title, 5 numbered lines, a table, sections ending in ":", "> " nudge drafts, a status line.
 */
import { channelName, firstName, type ChaserFacts, type ItemFacts } from "./compute";
import { draftNudge } from "./nudge";
import { dayMonth, localDate, longStamp } from "./time";

export interface Nudge {
  id: string;
  title: string;
  to: string;
  channel: string;
  text: string;
}

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const list = (xs: string[]) =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
const day = (f: ChaserFacts, ms: number) => dayMonth(localDate(ms, f.offset));
const workingDays = (hours: number) => Math.floor(hours / 24);

export function nudges(f: ChaserFacts): Nudge[] {
  return f.items
    .filter((i) => i.action === "nudge")
    .map((i) => ({
      id: i.id,
      title: i.title,
      to: i.contact,
      channel: channelName(i.channel),
      text: draftNudge(i, f.offset),
    }));
}

function summary(f: ChaserFacts): string[] {
  const by = (ids: string[]) => ids.map((id) => f.items.find((i) => i.id === id)!);
  const c = f.counts;
  const parts = [
    `${c.pending} pending`,
    `${c.approved} approved`,
    c.changes_requested ? `${c.changes_requested} with changes requested` : "",
    c.question_from_client ? `${plural(c.question_from_client, "question")} from the client` : "",
  ].filter(Boolean);
  const nudge = by(f.nudgeToday);
  const esc = by(f.escalate);
  const owe = by(f.needsReplyFromAgency);
  const oldest = by(f.pendingOldestFirst)[0];
  return [
    `${plural(f.items.length, "approval")} checked: ${list(parts)}.`,
    nudge.length
      ? `Nudge today: ${nudge.length} (${list(nudge.map((i) => `${i.title} for ${firstName(i.contact)}`))}).`
      : "Nudge today: none. Nobody is due a nudge yet.",
    esc.length
      ? `Escalate to the account manager: ${list(esc.map((i) => `${i.title} (${i.clientName}, ${plural(i.nudgesSent, "nudge")}, no reply)`))}.`
      : "Escalate to the account manager: nothing.",
    owe.length
      ? `We owe a reply on ${owe.length}: ${list(owe.map((i) => `${i.title} (${i.status === "changes_requested" ? "changes requested" : "client question"})`))}.`
      : "We owe no replies.",
    oldest
      ? `Oldest pending: ${oldest.title}, sent ${day(f, oldest.currentVersionSentMs)}, ${plural(workingDays(oldest.weekdayHoursSinceSent), "working day")} ago with no decision.`
      : "Nothing is pending.",
  ];
}

const NEXT: Record<ItemFacts["action"], string> = {
  nudge: "Nudge today",
  escalate: "Escalate",
  agency_reply: "We reply",
  wait: "Wait",
  none: "-",
};

export function needsHuman(f: ChaserFacts): string[] {
  const out: string[] = [];
  for (const i of f.items) {
    if (i.action === "escalate")
      out.push(
        `Escalate ${i.title} (${i.clientName}) to the account manager: ${plural(i.nudgesSent, "nudge")} and no reply since ${day(f, i.lastMessageMs)}.`,
      );
    if (i.status === "changes_requested")
      out.push(`We owe ${i.clientName} the next version of ${i.title}: "${short(i.decidingReply?.text)}"`);
    if (i.status === "question_from_client")
      out.push(`${i.contact} asked a question on ${i.title}: "${short(i.decidingReply?.text)}"`);
    if (i.decidingReply?.readBy === "claude" && i.status === "approved")
      out.push(
        `Confirm ${i.contact} approved ${i.title}. The AI read "${short(i.decidingReply.text)}" as a yes; the rules couldn't.`,
      );
    if (i.status === "pending" && i.unreadReplies.length)
      out.push(`Read ${firstName(i.contact)}'s reply on ${i.title} before nudging: "${short(i.unreadReplies.at(-1))}"`);
    if (i.reason.startsWith("client sent an auto-reply with no return date"))
      out.push(`Check when ${i.contact} is back: their auto-reply on ${i.title} gives no date.`);
    for (const n of i.notes) out.push(`${i.id} ${i.title}: ${n}`);
  }
  return out;
}

const short = (s: string | undefined) => {
  const t = (s ?? "").replace(/"/g, "'");
  return t.length > 140 ? t.slice(0, 137) + "..." : t;
};

export function render(f: ChaserFacts, owner: string, extraNeeds: string[] = []): string {
  const pending = f.pendingOldestFirst.map((id) => f.items.find((i) => i.id === id)!);
  const table = [
    "| Item | Client | Current version sent | Working days since sent | Since last message | Nudges | Next step |",
    "|---|---|---|---|---|---|---|",
    ...pending.map(
      (i) =>
        `| ${i.id} ${i.title} | ${i.clientName} | ${day(f, i.currentVersionSentMs)}${i.version > 1 ? ` (v${i.version})` : ""} | ${workingDays(i.weekdayHoursSinceSent)} | ${plural(workingDays(i.weekdayHoursSinceLast), "working day")} | ${i.nudgesSent} | ${NEXT[i.action]} |`,
    ),
  ];
  const all = nudges(f);
  const drafts = all.flatMap((n) => [`${n.id} ${n.title}, to ${n.to} on ${n.channel}:`, `> ${n.text}`]);
  const perContact = new Map<string, number>();
  for (const n of all) perContact.set(n.to, (perContact.get(n.to) ?? 0) + 1);
  for (const [to, n] of perContact)
    if (n > 1) drafts.push(`${to} gets ${n} nudges today. Send them as one message if that suits them better.`);
  const notNudged = f.items.filter((i) => i.action !== "nudge").map((i) => `- ${i.id} ${i.title}: ${i.reason}.`);
  const needs = [...extraNeeds, ...needsHuman(f)];

  return [
    `SUMMARY - Approvals as of ${longStamp(f.asOfMs, f.offset)}`,
    ...summary(f).map((l, i) => `${i + 1}. ${l}`),
    "",
    ...(pending.length ? table : ["Nothing is pending."]),
    "",
    "Draft nudges:",
    ...(drafts.length ? drafts : ["None today."]),
    "",
    "Not nudged today:",
    ...(notNudged.length ? notNudged : ["- Every pending item is nudged."]),
    "",
    `Needs a human: ${needs.length ? "" : "None"}`.trimEnd(),
    ...needs.map((n) => `- ${n}`),
    "",
    "Nothing has been sent. Copy each nudge into the client's channel once it's approved.",
    `Status: DRAFT - awaiting approval by ${owner}.`,
  ].join("\n");
}
