/**
 * Every decision is made here, in plain code: each item's status, who to nudge, who to escalate,
 * what the agency owes. The language model never decides; at most it reads a reply the rules couldn't.
 */
import { classifyAgency, classifyClient, type ClientKind } from "./classify";
import type { ApprovalLog, ClientIn, ItemIn, Msg } from "./input";
import { dayMonth, localDate, returnDateFrom, weekdayHours } from "./time";

export type Status = "pending" | "approved" | "changes_requested" | "question_from_client";

/** Wait this many weekday hours after the last message before nudging. */
export const NUDGE_AFTER_HOURS = 48;
/** After this many nudges, stop and escalate to the account manager. */
export const MAX_NUDGES = 3;

export interface ItemFacts {
  id: string;
  title: string;
  clientKey: string;
  clientName: string;
  contact: string;
  status: Status;
  /** When the version awaiting approval was first sent (ms). */
  currentVersionSentMs: number;
  /** Which version that is: 1 for the first, 2 after one re-send, and so on. */
  version: number;
  lastMessageMs: number;
  weekdayHoursSinceLast: number;
  /** Weekday hours since the current version was first sent. */
  weekdayHoursSinceSent: number;
  /** The client's last word on this version was "will check" or similar. */
  acknowledged: boolean;
  nudgesSent: number;
  /** The channel the client last wrote on (or "email"). */
  channel: string;
  outOfOfficeUntil: string | null;
  action: "nudge" | "escalate" | "agency_reply" | "wait" | "none";
  reason: string;
  /** The client reply that decided the status, if any. */
  decidingReply: { text: string; channel: string; kind: ClientKind; readBy: "rules" | "claude" } | null;
  /** Client replies the rules couldn't place (and Claude didn't, or wasn't asked). */
  unreadReplies: string[];
  notes: string[];
}

export interface ChaserFacts {
  asOfMs: number;
  offset: number;
  today: string;
  items: ItemFacts[];
  counts: Record<Status, number>;
  nudgeToday: string[];
  escalate: string[];
  needsReplyFromAgency: string[];
  pendingOldestFirst: string[];
}

/** A reading of a reply the rules marked unclear, from the language model. */
export type ReplyReadings = Map<string, ClientKind>;
export const replyKey = (itemId: string, msgIndex: number) => `${itemId}#${msgIndex}`;

const firstName = (contact: string) => contact.split(/\s+/)[0] ?? contact;

function walk(item: ItemIn, readings: ReplyReadings, asOfMs: number) {
  let status = "pending" as Status;
  let version = 0;
  let currentVersionSentMs = item.messages[0]!.at.ms;
  let reminders = 0;
  let decidingReply = null as ItemFacts["decidingReply"];
  let channel = "email";
  let lastMessageMs = item.messages[0]!.at.ms;
  let autoReply: Msg | null = null;
  const unreadReplies: string[] = [];
  const notes: string[] = [];
  let firstAgency = true;
  let acknowledged = false;

  item.messages.forEach((m, i) => {
    if (m.at.ms > asOfMs) {
      notes.push(`A message dated after the check time was left out. Check the log.`);
      return;
    }
    if (m.from === "agency") {
      lastMessageMs = m.at.ms;
      const kind = classifyAgency(m.text, firstAgency);
      firstAgency = false;
      if (kind === "version") {
        // A new version needs approving again, whatever the last one got.
        if (version === 0 || status !== "pending" || /\bv\d+\b|re-?approv|updated|revised/i.test(m.text)) {
          version++;
          currentVersionSentMs = m.at.ms;
          decidingReply = null;
          acknowledged = false;
        }
        status = "pending";
      } else if (kind === "reminder") {
        reminders++;
      } else if (status === "question_from_client") {
        // The agency answered the question: the ball is back with the client.
        status = "pending";
      }
      return;
    }

    channel = m.channel;
    let kind = classifyClient(m.text);
    let readBy: "rules" | "claude" = "rules";
    if (kind === "unclear") {
      const r = readings.get(replyKey(item.id, i));
      if (r && r !== "unclear") {
        kind = r;
        readBy = "claude";
      }
    }
    if (kind === "auto_reply") {
      autoReply = m;
      return; // not a human reply: it doesn't reset the clock
    }
    lastMessageMs = m.at.ms;
    if (kind === "unclear") {
      unreadReplies.push(m.text);
      return;
    }
    acknowledged = kind === "ack";
    if (kind === "ack") return; // "Ok will check" is still pending
    status = kind === "approval" ? "approved" : kind === "changes" ? "changes_requested" : "question_from_client";
    decidingReply = { text: m.text, channel: m.channel, kind, readBy };
  });

  if (version === 0) version = 1;
  return {
    status,
    version,
    currentVersionSentMs,
    reminders,
    decidingReply,
    channel,
    lastMessageMs,
    acknowledged,
    autoReply: autoReply as Msg | null,
    unreadReplies,
    notes: [...new Set(notes)],
  };
}

export function compute(log: ApprovalLog, readings: ReplyReadings = new Map()): ChaserFacts {
  const { asOf } = log;
  const today = localDate(asOf.ms, asOf.offset);

  const items: ItemFacts[] = log.items.map((item) => {
    const client: ClientIn = log.clients.get(item.clientKey)!;
    const w = walk(item, readings, asOf.ms);
    const hours = weekdayHours(w.lastMessageMs, asOf.ms, asOf.offset, log.holidays);
    const notes = [...w.notes];

    // The count in the log wins; if the thread shows more reminders than it says, trust the thread.
    let nudgesSent = item.nudgesSent ?? w.reminders;
    if (item.nudgesSent !== null && w.reminders > item.nudgesSent) {
      notes.push(
        `The log says ${item.nudgesSent} nudges but the thread has ${w.reminders} reminders. Using ${w.reminders}.`,
      );
      nudgesSent = w.reminders;
    }

    // Out of office: the client record, or a return date read from an auto-reply.
    let ooo = client.outOfOfficeUntil;
    if (w.autoReply) {
      const back = returnDateFrom(w.autoReply.text, w.autoReply.at.ms, asOf.offset);
      if (back && (!ooo || back > ooo)) ooo = back;
    }
    const away = !!ooo && ooo >= today;
    const autoReplyNoDate = !!w.autoReply && !ooo && w.lastMessageMs <= w.autoReply.at.ms && w.status === "pending";

    let action: ItemFacts["action"] = "none";
    let reason = "";
    if (w.status === "approved") {
      reason = w.decidingReply ? `approved on ${channelName(w.decidingReply.channel)}` : "approved";
    } else if (w.status === "changes_requested") {
      action = "agency_reply";
      reason = "changes requested, the agency owes the next version";
    } else if (w.status === "question_from_client") {
      action = "agency_reply";
      reason = "client asked a question, a person must answer";
    } else if (away) {
      action = "wait";
      reason = `client out of office until ${dayMonth(ooo!)}`;
    } else if (autoReplyNoDate) {
      action = "wait";
      reason = "client sent an auto-reply with no return date, check before nudging";
    } else if (w.unreadReplies.length) {
      action = "wait";
      reason = "the client replied in words the rules couldn't read, a person must read it first";
    } else if (hours < NUDGE_AFTER_HOURS) {
      action = "wait";
      reason =
        nudgesSent >= MAX_NUDGES
          ? `already nudged ${nudgesSent} times, escalate if there's no reply by ${NUDGE_AFTER_HOURS} weekday hours`
          : `last message less than 2 working days ago (${Math.floor(hours)} weekday hours)`;
    } else if (nudgesSent >= MAX_NUDGES) {
      action = "escalate";
      reason = `already nudged ${nudgesSent} times, escalate instead`;
    } else {
      action = "nudge";
      reason = `${Math.floor(hours)} weekday hours since the last message`;
    }

    return {
      id: item.id,
      title: item.title,
      clientKey: item.clientKey,
      clientName: client.name,
      contact: client.contact,
      status: w.status,
      currentVersionSentMs: w.currentVersionSentMs,
      version: w.version,
      lastMessageMs: w.lastMessageMs,
      weekdayHoursSinceLast: hours,
      weekdayHoursSinceSent: weekdayHours(w.currentVersionSentMs, asOf.ms, asOf.offset, log.holidays),
      acknowledged: w.acknowledged,
      nudgesSent,
      channel: w.channel,
      outOfOfficeUntil: ooo,
      action,
      reason,
      decidingReply: w.decidingReply,
      unreadReplies: w.unreadReplies,
      notes,
    };
  });

  const counts: Record<Status, number> = { pending: 0, approved: 0, changes_requested: 0, question_from_client: 0 };
  for (const it of items) counts[it.status]++;
  const ids = (f: (i: ItemFacts) => boolean) => items.filter(f).map((i) => i.id);
  return {
    asOfMs: asOf.ms,
    offset: asOf.offset,
    today,
    items,
    counts,
    nudgeToday: ids((i) => i.action === "nudge"),
    escalate: ids((i) => i.action === "escalate"),
    needsReplyFromAgency: ids((i) => i.action === "agency_reply"),
    pendingOldestFirst: items
      .filter((i) => i.status === "pending")
      .sort((a, b) => a.currentVersionSentMs - b.currentVersionSentMs || a.id.localeCompare(b.id))
      .map((i) => i.id),
  };
}

export function channelName(c: string): string {
  const k = c.toLowerCase();
  if (k === "whatsapp") return "WhatsApp";
  if (k === "email" || k === "e-mail" || k === "gmail") return "email";
  if (k === "slack") return "Slack";
  return c;
}

export { firstName };
