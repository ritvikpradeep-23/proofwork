/*
 * Matches a visitor's own words ("chasing clients for GST bills") to agents.
 * Runs in the browser, no API calls: light stemming, a synonym table for the words
 * Indian teams actually use, and IDF weighting so rare words count for more than
 * common ones. Pure functions, so it is unit-tested in tests/match.test.ts.
 */

export type MatchAgent = {
  id: string;
  niche: string;
  name: string;
  job: string;
  in: string;
  out: string;
  proof: string;
  hrs: number;
};

export type MatchResult = {
  agent: MatchAgent;
  score: number;
  /** The visitor's own words that matched, in the order they typed them. */
  matched: string[];
};

/** Multi-word phrases, rewritten to one canonical token before splitting. */
const PHRASES: [RegExp, string][] = [
  [/\bcash[\s-]+on[\s-]+delivery\b/g, " cod "],
  [/\bwhere(?:'s| is)? my (?:order|parcel|package)\b/g, " track order "],
  [/\bbill of lading\b/g, " bl "],
  [/\bproof of delivery\b/g, " pod "],
  [/\bpacking list\b/g, " packinglist "],
  [/\bno[\s-]+shows?\b/g, " noshow "],
  [/\b(?:don't|dont|do not|didn't|never|not) (?:show|turn|come)(?:ing)? up\b/g, " noshow "],
  [/\bmiss(?:ed|ing)? (?:their |the )?appointments?\b/g, " noshow "],
  [/\b(?:table|room) bookings?\b/g, " booking "],
  [/\bbook(?:ing)? a (?:table|room)\b/g, " booking "],
  [/\bjob (?:description|post|posting|ad)s?\b/g, " jd "],
  [/\brelease notes?\b/g, " changelog "],
  [/\bpull requests?\b/g, " changelog "],
  [/\bbillable (?:hours|time)\b/g, " timesheet "],
  [/\btime (?:sheets?|entries|entry|tracking|logs?)\b/g, " timesheet "],
  [/\bstand[\s-]?ups?\b/g, " standup "],
  [/\breport cards?\b/g, " remark "],
  [/\bquestion (?:papers?|banks?|sets?)\b/g, " practice "],
  [/\bsite visits?\b/g, " sitevisit "],
  [/\bdue dates?\b/g, " deadline "],
  [/\bfollow[\s-]?ups?\b/g, " chase "],
  [/\bsign[\s-]?offs?\b/g, " approval "],
  [/\bnew (?:hires?|joiners?|employees?)\b/g, " onboard "],
  [/\bbank statements?\b/g, " bank "],
  [/\bout of stock\b/g, " stock "],
  [/\bcustomer (?:support|service|care)\b/g, " ticket "],
  [/\bsocial media\b/g, " caption "],
  [/\bproduct (?:descriptions?|pages?|titles?)\b/g, " listing "],
  [/\blab (?:reports?|results?)\b/g, " lab "],
  [/\btest results?\b/g, " lab "],
  [/\bpurchase orders?\b/g, " supplier "],
  [/\bkick[\s-]?off\b/g, " brief "],
  [/\bcase (?:dates?|status)\b/g, " hearing "],
  [/\breal estate\b/g, " property "],
];

/** Synonym groups: every word in a group is read as its first word. Written unstemmed. */
const GROUPS: string[][] = [
  ["report", "reporting", "dashboard", "metrics", "analytics", "performance"],
  ["invoice", "bill", "billing", "receipt", "voucher"],
  ["gst", "gstr", "gstin", "gstr-2b", "2b", "itc", "tds", "roc", "tax", "compliance", "hsn"],
  ["reconcile", "reconciliation", "match", "matching", "mismatch", "mismatches"],
  ["chase", "chasing", "nudge", "remind", "reminder", "pending", "pester", "followup"],
  ["approval", "approve", "approved"],
  ["document", "paperwork", "kyc", "papers", "documents"],
  ["docs", "documentation", "readme"],
  ["lead", "enquiry", "inquiry", "enquiries", "inquiries", "prospect", "signup", "signups"],
  ["qualify", "qualified", "shortlist", "screen", "screener", "screening", "score", "scoring", "rank", "filter"],
  ["resume", "cv", "cvs", "candidate", "applicant", "hiring", "hire", "recruit", "recruitment", "recruiting"],
  ["interview", "interviews", "panel"],
  ["schedule", "scheduling", "slot", "slots", "availability", "invite", "calendar"],
  ["booking", "book", "appointment", "reservation", "reserve"],
  ["review", "reviews", "rating", "ratings", "zomato", "tripadvisor"],
  ["reply", "respond", "response", "answer", "replying"],
  ["question", "faq", "query", "queries", "doubt", "doubts"],
  ["ticket", "support", "complaint", "complaints", "helpdesk"],
  ["caption", "post", "posts", "social", "instagram", "content"],
  ["order", "orders"],
  ["track", "tracking", "status", "wismo"],
  ["delivery", "deliver", "dispatch", "shipping", "ship", "shipment", "courier", "awb", "consignment", "carrier"],
  ["cod", "rto"],
  ["confirm", "confirmation", "verify"],
  ["stock", "inventory", "reorder", "restock"],
  ["payment", "pay", "dues", "due", "outstanding", "collection", "emi", "instalment", "installment", "fee", "fees"],
  ["attendance", "absent", "absence", "absentee", "leave", "leaves"],
  ["payroll", "salary", "salaries"],
  ["meeting", "call", "calls", "recap", "minutes", "zoom", "meet", "transcript"],
  ["summary", "summarise", "summarize", "digest"],
  ["crm", "hubspot", "salesforce", "zoho", "pipedrive"],
  ["churn", "cancel", "cancellation", "retention", "usage", "at-risk"],
  ["changelog", "release", "releases", "merge", "merged"],
  ["bug", "bugs", "issue", "issues", "triage", "defect", "jira", "duplicate", "duplicates", "de-duplicate", "de-duplicates", "dedupe"],
  ["timesheet"],
  ["proposal", "sow", "pitch"],
  ["quote", "quotation", "estimate", "rate", "rates", "pricing"],
  ["hearing", "court", "ecourts", "case", "cases", "adjournment"],
  ["contract", "agreement", "clause", "clauses", "nda"],
  ["notice", "notices"],
  ["itinerary", "travel", "tour", "holiday", "traveller", "traveler", "package"],
  ["supplier", "vendor", "procurement", "purchase"],
  ["export", "customs", "packinglist", "bl"],
  ["listing", "listings", "catalog", "catalogue", "amazon", "flipkart", "marketplace"],
  ["competitor", "competitors", "competition", "rival"],
  ["brief", "briefs"],
  ["onboard", "onboarding", "joiner", "joiners", "induction"],
  ["jd"],
  ["whatsapp", "dm", "dms"],
  ["email", "gmail", "mail", "inbox", "emails"],
  ["noshow"],
  ["parent", "parents"],
  ["student", "students", "batch"],
  ["marks", "grades", "exam", "exams", "result", "results"],
  ["remark", "remarks", "feedback"],
  ["practice", "worksheet", "worksheets", "mcq", "mcqs"],
  ["standup"],
  ["lab", "diagnostic", "diagnostics", "pathology", "sample"],
  ["patient", "patients"],
  ["bank", "ledger", "bookkeeping", "categorise", "categorize"],
  ["deadline", "deadlines", "filing", "filings"],
  ["driver", "drivers", "trip", "trips", "fleet", "vehicle", "truck", "trucks"],
  ["pod"],
  ["property", "flat", "flats", "apartment", "unit", "units", "plot", "plots", "villa", "builder"],
  ["sitevisit", "visit", "visits"],
  ["buyer", "buyers", "customer", "customers"],
  ["menu", "special", "specials", "offer", "offers", "dish"],
  ["freight", "forwarder", "forwarders"],
  ["copy", "copywriting", "description", "descriptions"],
  ["ads", "ad", "campaign", "campaigns"],
];

/** Words that say nothing about which agent fits. */
const STOP = new Set(
  (
    "a an and are as at be been but by can could do does doing done each every for from get gets " +
    "getting had has have having he her his how i if in into is it its just like lot lots me more most " +
    "much my need needs of on or our ours out so some such take takes taking than that the their them " +
    "then there these they this those to too up us very want was we were what when which who whole why " +
    "will with would you your all also always day days daily week weeks weekly month months monthly " +
    "year time times hour hours team teams people person spend spends spent manual manually work works " +
    "working job jobs task tasks thing things stuff help please one two three new old etc everything " +
    "keep keeps make makes making go going hard boring slow lose losing waste wasting eats eating via " +
    "sending send sends write writes writing draft drafts drafting create creates prepare prepares " +
    "client clients table tables room rooms don't dont doesn't didn't not no never forget forgets forgot message messages msg msgs"
  ).split(" "),
);

/** Very light English stemmer: enough to fold plurals and -ing / -ed forms together. */
export function stem(w: string): string {
  if (w.length > 5 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith("es") && /(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

const CANON = new Map<string, string>();
for (const group of GROUPS) {
  const head = group[0]!;
  for (const w of group) {
    CANON.set(w, head);
    CANON.set(stem(w), head);
  }
}

function canon(word: string): string {
  return CANON.get(word) ?? CANON.get(stem(word)) ?? stem(word);
}

type Token = { term: string; word: string };

/** Split text into canonical terms, keeping the visitor's own words for "why this matched". */
export function tokenize(text: string): Token[] {
  // Phrases first. Each match becomes a placeholder like "\u00a70\u00a7" so its
  // original wording survives the split and can be shown back to the visitor.
  const found: Token[] = [];
  let s = ` ${text.toLowerCase().replace(/[\u2018\u2019]/g, "'")} `;
  for (const [re, rep] of PHRASES) {
    s = s.replace(re, (m) => {
      found.push({ term: rep.trim(), word: m.trim() });
      return ` \u00a7${found.length - 1}\u00a7 `;
    });
  }
  const out: Token[] = [];
  for (const raw of s.split(/[^a-z0-9'\u00a7-]+/)) {
    const ph = /^\u00a7(\d+)\u00a7$/.exec(raw);
    if (ph) {
      out.push(found[Number(ph[1])]!);
      continue;
    }
    const word = raw.replace(/^[-']+|[-']+$/g, "").replace(/'s$/, "");
    if (word.length < 2 || /^\d+$/.test(word) || STOP.has(word)) continue;
    const term = canon(word);
    if (STOP.has(term)) continue;
    out.push({ term, word });
  }
  return out;
}

/** How much each field of an agent counts. The name and job say most about what it does. */
const FIELD_WEIGHTS: [keyof MatchAgent, number][] = [
  ["name", 3],
  ["job", 2],
  ["in", 1.2],
  ["out", 1.2],
  ["proof", 0.6],
];

/** Score boost for agents built for the team type the visitor picked. */
const NICHE_BOOST = 1.6;

type Index = {
  docs: { agent: MatchAgent; weights: Map<string, number> }[];
  idf: Map<string, number>;
};

const indexCache = new WeakMap<readonly MatchAgent[], Index>();

function buildIndex(agents: readonly MatchAgent[]): Index {
  const cached = indexCache.get(agents);
  if (cached) return cached;
  const docs = agents.map((agent) => {
    const weights = new Map<string, number>();
    for (const [field, w] of FIELD_WEIGHTS) {
      for (const { term } of tokenize(String(agent[field]))) {
        weights.set(term, Math.max(weights.get(term) ?? 0, w));
      }
    }
    return { agent, weights };
  });
  const df = new Map<string, number>();
  for (const d of docs) for (const t of d.weights.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = new Map<string, number>();
  for (const [t, n] of df) idf.set(t, Math.log(1 + agents.length / n));
  const index = { docs, idf };
  indexCache.set(agents, index);
  return index;
}

/** Below this, a match is too thin to suggest. One rare word in a job is about 5. */
const MIN_SCORE = 2.5;

/**
 * Best agents for what the visitor typed, strongest first.
 * `niche` (optional) boosts that team type's agents without hiding the others.
 */
export function matchAgents(
  agents: readonly MatchAgent[],
  text: string,
  opts: { niche?: string | null; limit?: number } = {},
): MatchResult[] {
  const { niche = null, limit = 3 } = opts;
  const tokens = tokenize(text);
  if (!tokens.length) return [];
  const { docs, idf } = buildIndex(agents);

  const wordsFor = new Map<string, string[]>();
  for (const { term, word } of tokens) {
    const list = wordsFor.get(term) ?? [];
    if (!list.includes(word)) list.push(word);
    wordsFor.set(term, list);
  }

  const results: MatchResult[] = [];
  for (const { agent, weights } of docs) {
    let score = 0;
    const matched: string[] = [];
    for (const [term, words] of wordsFor) {
      const w = weights.get(term);
      if (!w) continue;
      score += w * (idf.get(term) ?? 0);
      matched.push(...words);
    }
    if (score === 0) continue;
    if (niche && agent.niche === niche) score *= NICHE_BOOST;
    results.push({ agent, score, matched });
  }

  results.sort((a, b) => b.score - a.score || b.agent.hrs - a.agent.hrs);
  const top = results[0]?.score ?? 0;
  if (top < MIN_SCORE) return [];
  // Drop the long tail: anything far weaker than the best match is noise.
  return results.filter((r) => r.score >= Math.max(MIN_SCORE, top * 0.4)).slice(0, limit);
}

/** Starter phrases per team type, shown as tappable suggestions. */
export const SUGGESTIONS: Record<string, string[]> = {
  agency: ["Weekly client reports", "Chasing client approvals", "Writing social captions"],
  saas: ["Support tickets piling up", "Writing release notes", "Call notes into the CRM"],
  ecom: ["Confirming COD orders", "Where is my order messages", "Replying to reviews"],
  ca: ["Typing invoices into Tally", "GSTR-2B mismatches", "Chasing client documents"],
  hr: ["Screening resumes", "Scheduling interviews", "Monthly attendance for payroll"],
  re: ["Replying to portal leads", "Booking site visits", "Payment reminders to buyers"],
  clinic: ["Booking appointments on WhatsApp", "Patients not showing up", "Telling patients reports are ready"],
  edu: ["Fee reminders to parents", "Admission enquiries", "Writing report card remarks"],
  legal: ["Tracking hearing dates", "Checking contracts", "Billable hours from email"],
  hosp: ["Table bookings from Instagram DMs", "Replying to Zomato reviews", "Building travel itineraries"],
  logi: ["Chasing shipment updates", "Checking export documents", "Collecting freight quotes"],
  dev: ["Daily client updates from standups", "Filling timesheets", "Triaging bug reports"],
  other: ["Chasing payments", "Replying to WhatsApp enquiries", "Making the weekly report"],
};
