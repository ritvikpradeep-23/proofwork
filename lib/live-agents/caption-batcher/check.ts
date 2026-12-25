/**
 * Every caption passes here after it's written, whoever wrote it. The first broken rule is
 * returned as a reason; a caption that breaks one is never printed.
 */
import type { BrandRules, Platform, Row } from "./input";
import { MAX_WORDS, type CaptionSettings } from "./settings";

export const PLATFORM_LIMITS: Record<Platform, { chars: number; hashtags: number }> = {
  Instagram: { chars: 2200, hashtags: 30 },
  LinkedIn: { chars: 3000, hashtags: 30 },
  X: { chars: 280, hashtags: 30 },
};

const HASHTAG = /#[\p{L}\p{M}\p{N}_]+/gu;
// Pictographs, flags and keycaps, but not ©, ® or ™.
const EMOJI = /(?![©®™])\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;

/** X counts most characters as 1, and emoji, CJK and the like as 2. */
export function xLength(s: string): number {
  let n = 0;
  for (const { segment } of new Intl.Segmenter("en", { granularity: "grapheme" }).segment(s)) {
    if (EMOJI.test(segment)) {
      n += 2;
      continue;
    }
    for (const ch of segment) {
      const c = ch.codePointAt(0)!;
      n += c <= 0x10ff || (c >= 0x2000 && c <= 0x200d) || (c >= 0x2010 && c <= 0x201f) || (c >= 0x2032 && c <= 0x2037) ? 1 : 2;
    }
  }
  return n;
}

export const hashtagsIn = (s: string) => s.match(HASHTAG) ?? [];
export const wordCount = (s: string) => s.replace(HASHTAG, " ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** Lowercase, one kind of space and quote, no invisible characters that could hide a word. */
const fold = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The banned word or phrase in this text, as a whole word (or its plural), or inside a hashtag. */
export function bannedIn(text: string, banned: string[], ignoreTags: string[] = []): string | null {
  const ignore = new Set(ignoreTags.map((t) => t.toLowerCase()));
  const tags = hashtagsIn(text).filter((t) => !ignore.has(t.toLowerCase()));
  const body = fold(text.replace(HASHTAG, " "));
  for (const b of banned) {
    const w = fold(b).trim();
    if (!w) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${esc(w).replace(/[ -]/g, "[ -]?")}(?:'?s)?(?![\\p{L}\\p{M}\\p{N}])`, "u");
    if (re.test(body)) return b;
    const joined = w.replace(/[^\p{L}\p{M}\p{N}]/gu, "");
    // Short words turn up inside innocent ones ("art" in #startup), so those need the whole tag.
    if (joined && tags.some((t) => (joined.length > 3 ? fold(t).includes(joined) : fold(t) === `#${joined}`))) return b;
  }
  return null;
}

/** Words that state a price, an offer or a claim. Allowed only when the row itself says them. */
const OFFERS =
  /₹|\brs\.?(?=\s*\d)|\binr\b|\$|%|\bper ?cent\b|\brupees?\b|\bdiscount(?:s|ed)?\b|\boffers?\b|\bsale\b|\bfree\b|\bfreebies?\b|\bcomplimentary\b|\bcash ?back\b|\bcoupons?\b|\bpromo(?: ?code)?\b|\bbogo\b|\bbuy (?:one|1|two|2),? get\b|\bhalf (?:the )?price\b|\bhalf[- ]off\b|\b(?:\w+ )?off (?:on|your|all|every|today)\b|\bdeals?\b|\bsavings?\b|\bcheap(?:er|est)?\b|\blow(?:er|est) prices?\b|\bno extra (?:cost|charge)\b|സൗജന്യ|കിഴിവ്|വിലക്കുറവ്|ഓഫർ/giu;
const CLAIMS =
  /\bbest(?:[- ]selling|seller)?\b|(?<!\w)no\.? ?1\b|#1\b|\bnumber one\b|\bguarantee[sd]?\b|\bclinically\b|\bscientifically\b|\bproven\b|\bcertified\b|\baward[- ]winning\b|\borganic\b|\bchemical[- ]free\b|\bpreservative[- ]free\b|\bsugar[- ]free\b|\bno added sugar\b|\bnatural\b|\bdoctor[- ]recommended\b|\brecommended by\b|\bcures?\b|\bheals?\b|\bworld'?s\b|\bindia'?s (?:first|only|largest|leading|favou?rite)\b|\bkerala'?s (?:first|only|largest|leading|favou?rite)\b|\bleading\b|\btrusted by\b|\bloved by\b|\blimited (?:time|stock|edition)\b|\bselling (?:out|fast)\b|\blast (?:day|few|chance)\b/giu;
const DONE = /\b(?:has been|was|is now) (?:posted|published|scheduled)\b/i;

const digits = (s: string) => (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => String(Number(n.replace(/,/g, ""))));

export function checkCaption(text: string, row: Row, rules: BrandRules, s: CaptionSettings): string | null {
  const body = text.trim();
  if (!body) return "it came back empty";
  const limit = PLATFORM_LIMITS[row.platform];
  const length = row.platform === "X" ? xLength(body) : body.length;
  if (length > limit.chars) return `it's ${length} characters and ${row.platform} allows ${limit.chars}`;
  const tags = hashtagsIn(body);
  const most = Math.min(limit.hashtags, Math.max(s.hashtags, rules.required.length));
  if (tags.length > most) return `it has ${tags.length} hashtags and the most is ${most}`;
  const have = new Set(tags.map((t) => t.toLowerCase()));
  const lost = rules.required.find((t) => !have.has(t.toLowerCase()));
  if (lost) return `the required hashtag ${lost} is missing`;
  if (wordCount(body) > MAX_WORDS[s.length]) return `it's longer than ${MAX_WORDS[s.length]} words`;
  if ((!s.emoji || rules.emoji === false) && EMOJI.test(body)) return "it has an emoji and emoji are off";

  const banned = bannedIn(body, rules.banned, rules.required);
  if (banned) return `it uses the banned word "${banned}"`;

  // What the row says is the only source of facts. Required hashtags are the brand's own words.
  const source = fold(`${row.topic} ${row.notes}`);
  const required = new Set(rules.required.map((t) => t.toLowerCase()));
  const said = fold(body.replace(HASHTAG, (t) => (required.has(t.toLowerCase()) ? " " : ` ${t.slice(1)} `)));
  const known = new Set(digits(`${source} ${row.date.split("-").join(" ")}`));
  const number = digits(said).find((n) => !known.has(n));
  if (number) return `the number ${number} isn't in the row`;
  for (const [re, kind] of [
    [OFFERS, "price or offer"],
    [CLAIMS, "claim"],
  ] as const)
    for (const m of (kind === "claim" ? `${said} ${fold(body)}` : said).matchAll(re))
      if (!source.includes(m[0].trim())) return `it makes a ${kind} the row doesn't ("${m[0].trim()}")`;
  if (DONE.test(said)) return "it says something was already posted";
  return null;
}
