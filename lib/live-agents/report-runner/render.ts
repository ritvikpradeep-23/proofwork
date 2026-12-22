/** Builds the draft from computed facts. Deterministic: same facts, same report. */
import { compareWord, type Facts, type PlatformFacts } from "./compute";
import type { ReportContext } from "./inputs";
import { fmtDate, fmtRange, groupIndian, inr, ratio } from "./format";

const pctStr = (p: number | null) => (p === null ? "n/a" : (Math.round(p) > 0 ? "+" : "") + Math.round(p) + "%");
const dShort = (iso: string) => fmtDate(iso).slice(0, 6); // "11 Dec"
const ga4Missing = (f: Facts) => f.ga4.missingDays.map(dShort).join(", ");

/** Exactly 5 summary lines, from facts only. */
export function templateSummary(f: Facts, ctx: ReportContext): string[] {
  const body: string[] = [];
  const brokenNames = f.breaks.map((b) => b.platform);

  if (f.mode === "sales") {
    if (f.ga4.revenue !== null && f.blendedRoas !== null) {
      const tgt = f.vsTarget ? ` vs ${ratio(f.vsTarget.target)} target (${f.vsTarget.good ? "above" : "below"})` : "";
      body.push(
        `We spent ${inr(f.totalSpend)} across ${f.platforms.map((p) => p.platform).join(" and ")} and GA4 recorded ${inr(f.ga4.revenue)} revenue: blended ROAS ${ratio(f.blendedRoas)}${tgt}.`,
      );
    } else {
      body.push(
        `We spent ${inr(f.totalSpend)} across ${f.platforms.map((p) => p.platform).join(" and ")}. No GA4 revenue was provided, so blended ROAS can't be calculated.`,
      );
    }
    if (f.wow.spendPct !== null && f.wow.revenuePct !== null)
      body.push(
        `Spend was ${pctStr(f.wow.spendPct)} ${compareWord(f).change} while GA4 revenue moved ${pctStr(f.wow.revenuePct)}.`,
      );
    else if (f.wow.spendPct !== null) body.push(`Spend was ${pctStr(f.wow.spendPct)} ${compareWord(f).change}.`);
    else if (f.wow.revenuePct !== null)
      body.push(`GA4 revenue moved ${pctStr(f.wow.revenuePct)} ${compareWord(f).change}.`);
    if (f.costPerPurchase !== null && f.ga4.purchases !== null) {
      const diff = f.wow.purchasesDiff;
      const d = diff === null ? "" : ` (${diff > 0 ? "+" : ""}${diff} ${compareWord(f).vs})`;
      body.push(`Cost per purchase (GA4) was ${inr(f.costPerPurchase)} on ${groupIndian(f.ga4.purchases)} orders${d}.`);
    }
    if (f.best && f.worst)
      body.push(
        `${f.best.campaign} (${f.best.platform}) returned the most per rupee at ${ratio(f.best.roas!)} platform ROAS; ${f.worst.campaign} (${f.worst.platform}) returned the least at ${ratio(f.worst.roas!)}.`,
      );
  } else {
    for (const p of f.platforms) {
      if (p.trackingBreakFrom) {
        const b = f.breaks.find((x) => x.platform === p.platform)!;
        const ev = b.event ? `, the same day as: "${b.event}"` : "";
        body.push(
          `${p.platform} recorded 0 conversions from ${dShort(b.from)} while still spending ${inr(p.spendWhileBroken)}${ev}. Tracking is likely broken, not a real drop.`,
        );
        if (p.reliable?.cpl != null)
          body.push(
            `Reliable ${p.platform} CPL (${fmtRange(p.reliable.from, p.reliable.to)} only): ${inr(p.reliable.cpl)}.`,
          );
      } else {
        const tgt =
          f.vsTarget && f.vsTarget.kind === "cpl" && p.cpl !== null
            ? ` vs ${inr(f.vsTarget.target)} target (${p.cpl <= f.vsTarget.target ? "better" : "worse"})`
            : "";
        body.push(
          `${p.platform} delivered ${groupIndian(p.conversions)} leads for ${inr(p.spend)}: CPL ${p.cpl === null ? "n/a" : inr(p.cpl)}${tgt}.`,
        );
      }
    }
    if (f.blendedCpl !== null && f.totalLeads !== null)
      body.push(
        `Across platforms: ${groupIndian(f.totalLeads)} leads for ${inr(f.totalSpend)}, CPL ${inr(f.blendedCpl)}.`,
      );
    if (f.wow.leadsDiff !== null && !brokenNames.length)
      body.push(`Leads changed by ${f.wow.leadsDiff > 0 ? "+" : ""}${f.wow.leadsDiff} ${compareWord(f).vs}.`);
    if (f.best && f.worst && f.best !== f.worst)
      body.push(
        `${f.best.campaign} had the lowest CPL (${inr(f.best.cpl!)}); ${f.worst.campaign} the highest (${inr(f.worst.cpl!)}).`,
      );
  }

  if (f.ga4.missingDays.length)
    body.push(`GA4 has no data for ${ga4Missing(f)}, so site totals are incomplete and were not estimated.`);

  // Line 5 is always the next step.
  let next: string;
  if (brokenNames.length) next = `Fix tracking before judging ${brokenNames.join(" and ")}'s performance.`;
  else if (f.ga4.missingDays.length)
    next = `Fix the missing GA4 days before comparing site totals ${compareWord(f).change}.`;
  else if (f.best && f.worst && f.best !== f.worst)
    next = `Suggested next step (for ${ctx.owner} to decide): test shifting budget from ${f.worst.campaign} toward ${f.best.campaign}.`;
  else
    next = `Suggested next step (for ${ctx.owner} to decide): keep the current split and review again ${f.days.length === 7 ? "next week" : "next period"}.`;

  const filler = [
    f.ga4.sessions !== null
      ? `GA4 recorded ${groupIndian(f.ga4.sessions)} sessions${f.wow.sessionsPct !== null ? ` (${pctStr(f.wow.sessionsPct)} ${compareWord(f).change})` : ""}.`
      : null,
    f.platformValue !== null
      ? `Platform-reported revenue (${f.platforms.map((p) => p.platform).join(" + ")}) was ${inr(f.platformValue)}; ${f.ga4.revenue !== null ? "GA4 is used as the real sales number" : "without GA4 it is not a measure of actual sales"}.`
      : null,
    `Total ad spend for the period: ${inr(f.totalSpend)}.`,
  ].filter((x): x is string => !!x);
  const lines = body.slice(0, 4);
  for (const x of filler) if (lines.length < 4 && !lines.includes(x)) lines.push(x);
  while (lines.length < 4) lines.push(`Total ad spend for the period: ${inr(f.totalSpend)}.`);
  return [...lines, next];
}

export function needsHuman(f: Facts): string[] {
  const out: string[] = [];
  for (const b of f.breaks)
    out.push(
      `Check the ${b.platform} Ads conversion tag: 0 conversions from ${dShort(b.from)}${b.event ? ` (same day as: "${b.event}")` : ""}.`,
    );
  if (f.ga4.missingDays.length) out.push(`Find out why GA4 is missing ${ga4Missing(f)}.`);
  if (f.mode === "sales" && !f.ga4.present)
    out.push("No GA4 export was uploaded: sales numbers are platform-reported only.");
  for (const c of f.noResults)
    out.push(
      `${c.campaign} (${c.platform}) spent ${inr(c.spend)} with no ${f.mode === "leads" ? "leads" : "sales"} in the period. Decide whether to pause or fix it.`,
    );
  if (f.outside.length) {
    const rows = f.outside.reduce((a, o) => a + o.rows, 0);
    const spend = f.outside.reduce((a, o) => a + o.spend, 0);
    const when = f.outside.map((o) => dShort(o.date)).join(", ");
    out.push(
      `${rows} ad ${rows === 1 ? "row" : "rows"} dated ${when} ${rows === 1 ? "falls" : "fall"} outside ${dShort(f.start)} to ${dShort(f.end)} (${inr(spend)} spend) and ${rows === 1 ? "was" : "were"} left out. Check the export's date range.`,
    );
  }
  out.push(...f.notes);
  return out;
}

function table(rows: string[][]): string {
  const [h, ...b] = rows;
  return [`| ${h!.join(" | ")} |`, `|${h!.map(() => "---").join("|")}|`, ...b.map((r) => `| ${r.join(" | ")} |`)].join(
    "\n",
  );
}

export function metricsTable(f: Facts, ctx: ReportContext): string {
  const p = ctx.prev;
  const row = (label: string, now: string, last: string | null, change: string | null) => [
    label,
    now,
    last ?? "-",
    change ?? "-",
  ];
  const r: string[][] = [["Metric", "This period", compareWord(f).column, "Change"]];
  r.push(
    row(
      "Ad spend",
      inr(f.totalSpend),
      p.spend !== undefined ? inr(p.spend) : null,
      f.wow.spendPct !== null ? pctStr(f.wow.spendPct) : null,
    ),
  );
  if (f.mode === "sales") {
    if (f.ga4.revenue !== null)
      r.push(
        row(
          "GA4 revenue",
          inr(f.ga4.revenue),
          p.revenue !== undefined ? inr(p.revenue) : null,
          f.wow.revenuePct !== null ? pctStr(f.wow.revenuePct) : null,
        ),
      );
    if (f.blendedRoas !== null)
      r.push(
        row("Blended ROAS (GA4)", ratio(f.blendedRoas), p.revenue && p.spend ? ratio(p.revenue / p.spend) : null, null),
      );
    if (f.ga4.purchases !== null)
      r.push(
        row(
          "GA4 purchases",
          groupIndian(f.ga4.purchases),
          p.purchases !== undefined ? groupIndian(p.purchases) : null,
          f.wow.purchasesDiff !== null ? (f.wow.purchasesDiff > 0 ? "+" : "") + f.wow.purchasesDiff : null,
        ),
      );
    if (f.costPerPurchase !== null)
      r.push(
        row(
          "Cost per purchase (GA4)",
          inr(f.costPerPurchase),
          p.spend && p.purchases ? inr(p.spend / p.purchases) : null,
          null,
        ),
      );
    if (f.platformValue !== null)
      r.push(row("Platform-reported revenue (not actual sales)", inr(f.platformValue), null, null));
  } else {
    for (const pl of f.platforms) {
      r.push(row(`${pl.platform} spend`, inr(pl.spend), null, null));
      if (pl.trackingBreakFrom && pl.reliable) {
        r.push(
          row(
            `${pl.platform} conversions (${fmtRange(pl.reliable.from, pl.reliable.to)}, reliable)`,
            groupIndian(pl.reliable.conversions),
            null,
            null,
          ),
        );
        r.push(
          row(
            `${pl.platform} CPL (${fmtRange(pl.reliable.from, pl.reliable.to)}, reliable)`,
            pl.reliable.cpl !== null ? inr(pl.reliable.cpl) : "n/a",
            null,
            null,
          ),
        );
      } else {
        r.push(row(`${pl.platform} leads`, groupIndian(pl.conversions), null, null));
        r.push(row(`${pl.platform} CPL`, pl.cpl !== null ? inr(pl.cpl) : "n/a", null, null));
      }
    }
    if (f.ga4.leads !== null)
      r.push(
        row(
          `GA4 form submits${f.ga4.missingDays.length ? " (days with data only)" : ""}`,
          groupIndian(f.ga4.leads),
          null,
          null,
        ),
      );
  }
  if (f.ga4.sessions !== null)
    r.push(
      row(
        `GA4 sessions${f.ga4.missingDays.length ? " (days with data only)" : ""}`,
        groupIndian(f.ga4.sessions),
        p.sessions !== undefined ? groupIndian(p.sessions) : null,
        f.wow.sessionsPct !== null ? pctStr(f.wow.sessionsPct) : null,
      ),
    );
  return table(r);
}

export function campaignTable(f: Facts): string {
  const sales = f.mode === "sales";
  const r: string[][] = [
    sales
      ? ["Platform", "Campaign", "Spend", "Purchases (platform)", "ROAS (platform)"]
      : ["Platform", "Campaign", "Spend", "Leads", "CPL"],
  ];
  for (const c of [...f.campaigns].sort((a, b) => b.spend - a.spend)) {
    const flag = c.trackingBreakFrom ? " ⚠ tracking" : "";
    r.push([
      c.platform,
      c.campaign + flag,
      inr(c.spend),
      String(Math.round(c.conversions * 10) / 10),
      sales
        ? c.roas !== null
          ? ratio(c.roas)
          : "n/a"
        : c.trackingBreakFrom
          ? "unreliable"
          : c.cpl !== null
            ? inr(c.cpl)
            : "n/a",
    ]);
  }
  return table(r);
}

export function renderReport(f: Facts, ctx: ReportContext, summary: string[], needs: string[]): string {
  return [
    `SUMMARY - ${ctx.clientName}, ${fmtRange(f.start, f.end)}`,
    ...summary.map((s, i) => `${i + 1}. ${s}`),
    "",
    metricsTable(f, ctx),
    "",
    campaignTable(f),
    "",
    `Needs a human: ${needs.length ? "" : "None"}`,
    ...needs.map((n) => `- ${n}`),
    "",
    `Status: DRAFT - awaiting approval by ${ctx.owner}.`,
  ].join("\n");
}

export type { PlatformFacts };
