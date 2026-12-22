/**
 * Reads what each message on an approval thread means, with fixed rules.
 * A client reply the rules can't place is "unclear": never treated as a decision.
 */

export type ClientKind = "approval" | "changes" | "question" | "ack" | "auto_reply" | "unclear";
export type AgencyKind = "version" | "reminder" | "other";

const AUTO_REPLY =
  /^(auto[- ]?reply|automatic reply|out of (the )?office)\b|\b(i'?m|i am) (currently )?(on leave|out of (the )?office|away|travell?ing)\b|\bon (annual |sick )?leave (until|till)\b|\blimited access to (my )?(email|mail)\b/i;

const APPROVAL =
  /\b(approved?|approving|go ahead|go live|good to go|ok(ay)? to (print|post|publish|go( live)?|share|run)|green light|signed? off|lgtm|ship it|all good|looks? (great|good|perfect|fine|lovely|amazing)|love (it|this)|perfect|go for it|(please )?(print|publish|post) it|yes,? (please )?(go|proceed|publish|post|print)|you can (go ahead|proceed|publish|post|print))\b|[👍✅👌]/iu;

/** "not approved", "don't go ahead", "isn't good to go", "no, …": never an approval. */
const NEGATED =
  /(\b(not|never|no|nope|hold off|wait)\b|n['’]t\b)[^.!?]{0,25}\b(approve|approved|go ahead|go live|good to go|fine|okay|ok|print|publish|post)\b|^\s*(no|nope|not yet)\b/i;

const CHANGE_VERBS =
  "make|change|move|use|try|swap|replace|remove|add|increase|reduce|fix|update|redo|revise|tweak|adjust|correct|shorten|lengthen|resize";
const CHANGES = new RegExp(
  `\\b(but|instead|bigger|smaller|larger|darker|lighter|bolder|wrong|typo|should be|needs? to (be|change)|(please|kindly|pls) (${CHANGE_VERBS})|(can|could|would) (you|we) (please )?(${CHANGE_VERBS})|(${CHANGE_VERBS}) (the|it|this|that|our|a)\\b|changes?\\b)`,
  "i",
);

/** A promise to decide later is not a decision. */
const LATER =
  /\b(will|i'll|i['’]ll|we['’]ll|shall|going to|gonna|let me|need to|have to|yet to|plan to|try to)\s+(\w+\s+)?(approve|sign off|confirm|go ahead)\b/i;
/** A yes on a condition is a change request in disguise. */
const IF = /\b(once|if|as long as|provided|subject to|only after)\b/i;

/** A "?" anywhere, or a wh-word at the start ("what size is this"). "Will approve by EOD" is not a question. */
const QUESTION = /\?|^\s*(what|when|which|how|why|where|who)\b/i;

const ACK =
  /\b(will (check|look|review|see|get back|revert|share|confirm|update)|let me (check|look|see)|(ok|okay|noted|thanks|thank you|thx|received|got it|seen|sure)\b)/i;

/** "No changes needed", "nothing to change": these say yes, so they mustn't count as change requests. */
const NO_CHANGES =
  /\b(no (more |further )?changes?( (needed|required|from (me|us|our side)))?|nothing (else )?to change|(don'?t|do not) change anything)\b/gi;

export function classifyClient(text: string): ClientKind {
  const t = text.replace(NO_CHANGES, " ").trim();
  if (!t) return "unclear";
  if (AUTO_REPLY.test(t)) return "auto_reply";
  const negated = NEGATED.test(t);
  // A yes counts only in a sentence that isn't a question ("Can I approve it tomorrow?"),
  // isn't a promise ("will approve by EOD") and isn't conditional ("approve once the logo is fixed").
  const sentences = t.match(/[^.!?\n]+[.!?]*/g) ?? [t];
  const approval =
    !negated && sentences.some((x) => !x.includes("?") && APPROVAL.test(x) && !LATER.test(x) && !IF.test(x));
  const conditional = sentences.some((x) => APPROVAL.test(x) && IF.test(x));
  const changes = CHANGES.test(t) || conditional;
  // A partial yes with change requests is not an approval: the agency owes the next version.
  if (changes) return "changes";
  if (approval) return "approval";
  if (QUESTION.test(t)) return "question";
  if (negated) return "unclear";
  if (ACK.test(t) || LATER.test(t)) return "ack";
  return "unclear";
}

const REMINDER =
  /\b(remind(er|ing)?|follow(ing)?[- ]?up|nudge|checking in|chasing|bump(ing)?|circling back|any update|just checking)\b/i;
const VERSION =
  /\b(attached|attaching|v\d+|version|updated|revised|re-?approv\w*|new (cut|draft|version|file)|for (your )?approval|please approve|ok(ay)? to print|here (is|are)|sharing)\b/i;

export function classifyAgency(text: string, isFirst: boolean): AgencyKind {
  if (REMINDER.test(text) && !/\bv\d+\b|\bre-?approv/i.test(text)) return "reminder";
  if (isFirst || VERSION.test(text)) return "version";
  return "other";
}
