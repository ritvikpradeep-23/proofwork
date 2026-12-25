/**
 * The approval log: clients, and each item's thread of messages. Validated strictly; nothing is guessed.
 */
import { z } from "zod";
import { parseStamp, type Stamp } from "./time";

export class InputError extends Error {}

export const LIMITS = {
  maxBytes: 512_000,
  maxItems: 300,
  maxMessagesPerItem: 100,
  maxTextChars: 2_000,
};

/** Strip control and markup characters; keep emoji and Indian scripts. */
export function cleanText(s: string, max: number): string {
  return s
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/[<>|`*_#[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date like 2026-11-27");
const text = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((s) => cleanText(s, max));

const Message = z.object({
  at: z.string(),
  channel: text(30).optional(),
  from: z.enum(["agency", "client"]),
  text: z.string().max(LIMITS.maxTextChars * 2),
});

const Client = z.object({
  name: text(80).pipe(z.string().min(1, "needs a name")),
  contact: text(80).pipe(z.string().min(1, "needs a contact name")),
  email: z.string().max(200).optional(),
  out_of_office_until: isoDate.optional().nullable(),
});

const Item = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, "item ids may only use letters, digits, - and _ (up to 40)"),
  client: z.string().max(60),
  title: text(120).pipe(z.string().min(1, "needs a title")),
  nudges_sent: z.number().int().min(0).max(50).optional(),
  messages: z.array(Message).min(1, "needs at least one message").max(LIMITS.maxMessagesPerItem),
});

const Log = z.object({
  as_of: z.string().optional(),
  holidays: z.array(isoDate).max(60).optional(),
  clients: z.record(z.string().max(60), Client),
  items: z.array(Item).min(1, "has no items").max(LIMITS.maxItems),
});

export interface Msg {
  at: Stamp;
  channel: string;
  from: "agency" | "client";
  text: string;
}
export interface ItemIn {
  id: string;
  clientKey: string;
  title: string;
  nudgesSent: number | null;
  messages: Msg[];
}
export interface ClientIn {
  name: string;
  contact: string;
  outOfOfficeUntil: string | null;
}
export interface ApprovalLog {
  asOf: Stamp;
  asOfGiven: boolean;
  holidays: Set<string>;
  clients: Map<string, ClientIn>;
  items: ItemIn[];
}

/** India Standard Time, used when the log gives no check time. */
const IST = 330;

export function readLog(raw: string, now: number = Date.now()): ApprovalLog {
  if (raw.length > LIMITS.maxBytes) throw new InputError("The approval log is larger than 512 KB, so export only the open items.");
  let json: unknown;
  try {
    json = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    throw new InputError("The approval log isn't valid JSON. Check for a missing comma or quote.");
  }
  const parsed = Log.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0]!;
    const where = first.path.length ? first.path.join(".") : "the log";
    throw new InputError(`${where}: ${first.message}, so fix that in the log and try again.`);
  }
  const d = parsed.data;

  let asOf: Stamp = { ms: now, offset: IST };
  if (d.as_of) {
    const s = parseStamp(d.as_of);
    if (!s)
      throw new InputError(
        `as_of "${d.as_of.slice(0, 30)}" needs a date, time and offset, like 2026-11-23T10:00+05:30.`,
      );
    asOf = s;
  }

  const clients = new Map<string, ClientIn>();
  for (const [key, c] of Object.entries(d.clients))
    clients.set(key, { name: c.name, contact: c.contact, outOfOfficeUntil: c.out_of_office_until ?? null });

  const seen = new Set<string>();
  const items: ItemIn[] = d.items.map((it) => {
    if (seen.has(it.id)) throw new InputError(`Item ${it.id} appears twice, so give each item its own id.`);
    seen.add(it.id);
    if (!clients.has(it.client))
      throw new InputError(`Item ${it.id}: client "${cleanText(it.client, 40)}" isn't in clients, so add it there or correct the name.`);
    const messages = it.messages.map((m, i) => {
      const at = parseStamp(m.at);
      if (!at)
        throw new InputError(
          `Item ${it.id}, message ${i + 1}: "${cleanText(m.at, 30)}" needs a date, time and offset, like 2026-11-17T11:00+05:30.`,
        );
      return { at, channel: m.channel || "email", from: m.from, text: cleanText(m.text, LIMITS.maxTextChars) };
    });
    // Threads are read in time order whatever order the export used.
    messages.sort((a, b) => a.at.ms - b.at.ms);
    return { id: it.id, clientKey: it.client, title: it.title, nudgesSent: it.nudges_sent ?? null, messages };
  });

  return { asOf, asOfGiven: !!d.as_of, holidays: new Set(d.holidays ?? []), clients, items };
}
