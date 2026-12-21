/**
 * Every number in the report is computed here, in plain code.
 * The language model never does arithmetic.
 */
import { InputError } from "./csv";
import type { AdRow, Ga4Row, ParsedInput, Platform, ReportContext } from "./inputs";

export interface CampaignFacts {
  platform: Platform;
  campaign: string;
  spend: number;
  conversions: number;
  value: number | null;
  roas: number | null; // platform-reported value / spend
  cpl: number | null; // spend / conversions
  trackingBreakFrom: string | null;
}

export interface PlatformFacts {
  platform: Platform;
  spend: number;
  conversions: number;
  value: number | null;
  clicks: number | null;
  cpl: number | null;
  trackingBreakFrom: string | null;
  /** Numbers for the days before tracking broke, if it did. */
  reliable: { from: string; to: string; spend: number; conversions: number; cpl: number | null } | null;
  /** Spend during the broken days. */
  spendWhileBroken: number;
}

export interface TrackingBreak {
  platform: Platform;
  from: string;
  event: string | null; // a user-supplied note on the same date
}

export interface Facts {
  mode: "sales" | "leads";
  start: string;
  end: string;
  days: string[];
  platforms: PlatformFacts[];
  campaigns: CampaignFacts[];
  totalSpend: number;
  platformValue: number | null; // Meta + Google reported revenue. Never "actual sales".
  ga4: {
    present: boolean;
    missingDays: string[];
    sessions: number | null;
    purchases: number | null;
    revenue: number | null;
    leads: number | null;
  };
  blendedRoas: number | null; // GA4 revenue / total spend
  costPerPurchase: number | null; // total spend / GA4 purchases
  totalLeads: number | null; // leads mode: platform leads
  blendedCpl: number | null;
  vsTarget: { kind: "roas" | "cpl"; target: number; value: number; good: boolean } | null;
  wow: {
    spendPct: number | null;
    revenuePct: number | null;
    purchasesDiff: number | null;
    sessionsPct: number | null;
    leadsDiff: number | null;
  };
  best: CampaignFacts | null;
  worst: CampaignFacts | null;
  breaks: TrackingBreak[];
}

const sum = (xs: (number | null)[]) => xs.reduce<number>((a, b) => a + (b ?? 0), 0);
const allNull = (xs: (number | null)[]) => xs.every((x) => x === null);
const pct = (now: number | null, before: number | undefined) =>
  now === null || before === undefined || before === 0 ? null : ((now - before) / before) * 100;

function daysBetween(a: string, b: string): string[] {
  const out: string[] = [];
  const d = new Date(a + "T00:00:00Z");
  const end = new Date(b + "T00:00:00Z");
  while (d <= end && out.length < 400) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

/**
 * Tracking break: spend continues but conversions drop to exactly 0 for the
 * last 2+ days, after days that averaged at least 2 conversions.
 * That pattern is almost always a broken tag, not real performance.
 */
function findBreak(rows: AdRow[], days: string[]): string | null {
  const byDay = new Map<string, { spend: number; conv: number | null }>();
  for (const r of rows) {
    const cur = byDay.get(r.date) ?? { spend: 0, conv: null };
    cur.spend += r.spend;
    if (r.conversions !== null) cur.conv = (cur.conv ?? 0) + r.conversions;
    byDay.set(r.date, cur);
  }
  const series = days.map((d) => ({ d, ...(byDay.get(d) ?? { spend: 0, conv: null }) }));
  let i = series.length;
  while (i > 0 && series[i - 1]!.conv === 0 && series[i - 1]!.spend > 0) i--;
  const zeroRun = series.length - i;
  if (zeroRun < 2 || i < 2) return null;
  const before = series.slice(0, i).filter((s) => s.conv !== null);
  const avg = before.length ? sum(before.map((s) => s.conv)) / before.length : 0;
  return avg >= 2 ? series[i]!.d : null;
}

export function compute(input: ParsedInput, ctx: ReportContext): Facts {
  const dates = [...new Set(input.ads.map((r) => r.date))].sort();
  const start = dates[0]!;
  const end = dates[dates.length - 1]!;
  const days = daysBetween(start, end);
  if (days.length > 31)
    throw new InputError("The ad exports cover more than 31 days. Export one week (or one month at most).");

  // Platforms
  const platforms: PlatformFacts[] = input.platforms.map((p) => {
    const rows = input.ads.filter((r) => r.platform === p);
    const spend = sum(rows.map((r) => r.spend));
    const conversions = sum(rows.map((r) => r.conversions));
    const value = allNull(rows.map((r) => r.value)) ? null : sum(rows.map((r) => r.value));
    const clicks = allNull(rows.map((r) => r.clicks)) ? null : sum(rows.map((r) => r.clicks));
    const brk = findBreak(rows, days);
    let reliable: PlatformFacts["reliable"] = null;
    let spendWhileBroken = 0;
    if (brk) {
      const ok = rows.filter((r) => r.date < brk);
      const s = sum(ok.map((r) => r.spend));
      const c = sum(ok.map((r) => r.conversions));
      const okDays = [...new Set(ok.map((r) => r.date))].sort();
      reliable = {
        from: okDays[0]!,
        to: okDays[okDays.length - 1]!,
        spend: s,
        conversions: c,
        cpl: c > 0 ? s / c : null,
      };
      spendWhileBroken = sum(rows.filter((r) => r.date >= brk).map((r) => r.spend));
    }
    return {
      platform: p,
      spend,
      conversions,
      value,
      clicks,
      cpl: conversions > 0 ? spend / conversions : null,
      trackingBreakFrom: brk,
      reliable,
      spendWhileBroken,
    };
  });

  // Campaigns
  const keys = [...new Set(input.ads.map((r) => r.platform + "\u0000" + r.campaign))];
  const campaigns: CampaignFacts[] = keys.map((k) => {
    const [platform, campaign] = k.split("\u0000") as [Platform, string];
    const rows = input.ads.filter((r) => r.platform === platform && r.campaign === campaign);
    const spend = sum(rows.map((r) => r.spend));
    const conversions = sum(rows.map((r) => r.conversions));
    const value = allNull(rows.map((r) => r.value)) ? null : sum(rows.map((r) => r.value));
    return {
      platform,
      campaign,
      spend,
      conversions,
      value,
      roas: value !== null && spend > 0 ? value / spend : null,
      cpl: conversions > 0 ? spend / conversions : null,
      trackingBreakFrom: findBreak(rows, days),
    };
  });
  if (campaigns.length > 60) throw new InputError("More than 60 campaigns. Filter the export to active campaigns.");

  const totalSpend = sum(platforms.map((p) => p.spend));
  const platformValue = platforms.some((p) => p.value !== null) ? sum(platforms.map((p) => p.value)) : null;

  // GA4: only days with real values count. Blank days are reported, never filled in.
  const ga4Days = new Map<string, Ga4Row>();
  for (const r of input.ga4) if (days.includes(r.date)) ga4Days.set(r.date, r);
  const hasValues = (r: Ga4Row | undefined) =>
    !!r && [r.sessions, r.purchases, r.revenue, r.leads].some((v) => v !== null);
  const missingDays = input.hasGa4 ? days.filter((d) => !hasValues(ga4Days.get(d))) : [];
  const g = [...ga4Days.values()].filter(hasValues);
  const ga4 = {
    present: input.hasGa4,
    missingDays,
    sessions: input.hasGa4 && !allNull(g.map((r) => r.sessions)) ? sum(g.map((r) => r.sessions)) : null,
    purchases: input.hasGa4 && !allNull(g.map((r) => r.purchases)) ? sum(g.map((r) => r.purchases)) : null,
    revenue: input.hasGa4 && !allNull(g.map((r) => r.revenue)) ? sum(g.map((r) => r.revenue)) : null,
    leads: input.hasGa4 && !allNull(g.map((r) => r.leads)) ? sum(g.map((r) => r.leads)) : null,
  };

  const blendedRoas = ctx.mode === "sales" && ga4.revenue !== null && totalSpend > 0 ? ga4.revenue / totalSpend : null;
  const costPerPurchase = ctx.mode === "sales" && ga4.purchases ? totalSpend / ga4.purchases : null;

  // Leads: only count platforms whose tracking is healthy.
  const healthy = platforms.filter((p) => !p.trackingBreakFrom);
  const totalLeads = ctx.mode === "leads" ? sum(platforms.map((p) => p.conversions)) : null;
  const blendedCpl =
    ctx.mode === "leads" && healthy.length === platforms.length && totalLeads ? totalSpend / totalLeads : null;

  let vsTarget: Facts["vsTarget"] = null;
  if (ctx.mode === "sales" && ctx.targetRoas && blendedRoas !== null)
    vsTarget = { kind: "roas", target: ctx.targetRoas, value: blendedRoas, good: blendedRoas >= ctx.targetRoas };
  if (ctx.mode === "leads" && ctx.targetCpl) {
    const ref = blendedCpl ?? healthy[0]?.cpl ?? null;
    if (ref !== null) vsTarget = { kind: "cpl", target: ctx.targetCpl, value: ref, good: ref <= ctx.targetCpl };
  }

  // Best / worst: only campaigns with real tracking and meaningful spend.
  const ranked = campaigns
    .filter((c) => !c.trackingBreakFrom && c.spend > 0)
    .map((c) => ({ c, score: ctx.mode === "sales" ? c.roas : c.cpl === null ? null : -c.cpl }))
    .filter((x): x is { c: CampaignFacts; score: number } => x.score !== null)
    .sort((a, b) => b.score - a.score);
  const best = ranked.length >= 2 ? ranked[0]!.c : null;
  const worst = ranked.length >= 2 ? ranked[ranked.length - 1]!.c : null;

  const breaks: TrackingBreak[] = platforms
    .filter((p) => p.trackingBreakFrom)
    .map((p) => ({
      platform: p.platform,
      from: p.trackingBreakFrom!,
      event: ctx.events.find((e) => e.date === p.trackingBreakFrom)?.note ?? null,
    }));

  return {
    mode: ctx.mode,
    start,
    end,
    days,
    platforms,
    campaigns,
    totalSpend,
    platformValue,
    ga4,
    blendedRoas,
    costPerPurchase,
    totalLeads,
    blendedCpl,
    vsTarget,
    wow: {
      spendPct: pct(totalSpend, ctx.prev.spend),
      revenuePct: pct(ga4.revenue, ctx.prev.revenue),
      purchasesDiff:
        ga4.purchases !== null && ctx.prev.purchases !== undefined ? ga4.purchases - ctx.prev.purchases : null,
      sessionsPct: pct(ga4.sessions, ctx.prev.sessions),
      leadsDiff: totalLeads !== null && ctx.prev.leads !== undefined ? totalLeads - ctx.prev.leads : null,
    },
    best,
    worst,
    breaks,
  };
}
