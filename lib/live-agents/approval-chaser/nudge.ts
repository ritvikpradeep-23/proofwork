/**
 * Draft nudges. Short, polite, first name, the item's title, the date it was sent. Nothing pushy,
 * no deadlines the agency didn't set, no claim that anything is late.
 */
import { firstName, type ItemFacts } from "./compute";
import { dayMonth, localDate } from "./time";

export const MAX_NUDGE_CHARS = 400;
const PUSHY =
  /\b(urgent(ly)?|asap|immediately|right away|final (reminder|notice)|last chance|overdue|deadline|chasing)\b|!{2,}/i;

export function draftNudge(it: ItemFacts, offset: number): string {
  const name = firstName(it.contact);
  const sent = dayMonth(localDate(it.currentVersionSentMs, offset));
  const bare = it.title.replace(/^the\s+/i, "");
  const what = it.version > 1 ? `the updated ${bare}` : `the ${bare}`;
  const text = it.acknowledged
    ? `Hi ${name}, thanks for saying you'd take a look at ${what} from ${sent}. Whenever you're ready, a quick "approved" or a note on what to change is all we need. Thank you.`
    : it.nudgesSent === 0
      ? `Hi ${name}, just checking in on ${what} we shared on ${sent}. When you get a moment, could you let us know if it's approved or if you'd like any changes? Thank you.`
      : `Hi ${name}, a gentle follow-up on ${what} from ${sent}. A quick "approved" is all we need, or tell us what to change and we'll take care of it. Thanks so much.`;
  return nudgeIsSafe(text, it)
    ? text
    : `Hi ${name}, a gentle follow-up on the ${bare}. Could you let us know if it's approved? Thank you.`;
}

/** The checks every nudge passes before it's shown. */
export function nudgeIsSafe(text: string, it: Pick<ItemFacts, "contact" | "title">): boolean {
  return (
    text.length < MAX_NUDGE_CHARS &&
    text.startsWith(`Hi ${firstName(it.contact)},`) &&
    text.toLowerCase().includes(it.title.replace(/^the\s+/i, "").toLowerCase()) &&
    !PUSHY.test(text)
  );
}
