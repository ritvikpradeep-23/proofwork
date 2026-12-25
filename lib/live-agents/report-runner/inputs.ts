/**
 * Turns uploaded files + the form into clean, typed rows.
 * Each CSV is recognised by its column headers, not its file name.
 */
import { z } from "zod";
import { InputError, date, num, parseCsv, statedRange, type Table } from "./csv";
import { cleanText, inr } from "./format";

export type Platform = "Meta" | "Google";

export interface AdRow {
  platform: Platform;
  date: string;
  campaign: string;
  spend: number;
  clicks: number | null;
  impressions: number | null;
  conversions: number | null; // purchases (sales mode) or leads (leads mode)
  value: number | null; // platform-reported revenue, sales mode only
}

export interface Ga4Row {
  date: string;
  sessions: number | null;
  purchases: number | null;
  revenue: number | null;
  leads: number | null; // form submits etc.
}

const pick = (t: Table, ...names: string[]) => names.find((n) => t.headers.includes(n));

export const ContextSchema = z.object({
  clientName: z.string().trim().min(1, "Client name is required, so fill it in under About the client.").max(80),
  owner: z.string().trim().min(1, "Who approves the report is required, so fill in Who approves it.").max(60),
  mode: z.enum(["sales", "leads"]),
  targetRoas: z.number().positive().max(100).optional(),
  targetCpl: z.number().positive().max(10_000_000).optional(),
  prev: z
    .object({
      spend: z.number().nonnegative().max(1e10).optional(),
      revenue: z.number().nonnegative().max(1e11).optional(),
      purchases: z.number().int().nonnegative().max(1e8).optional(),
      sessions: z.number().int().nonnegative().max(1e9).optional(),
      leads: z.number().int().nonnegative().max(1e8).optional(),
    })
    .default({}),
  events: z
    .array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), note: z.string().trim().min(1).max(140) }))
    .max(10)
    .default([]),
});
export type ReportContext = z.infer<typeof ContextSchema>;

export interface ParsedInput {
  ads: AdRow[];
  ga4: Ga4Row[];
  hasGa4: boolean;
  platforms: Platform[];
  /** Things found while reading that a person should know (dropped repeats, totals that don't add up). */
  notes: string[];
  /** The date range an ads export says it covers, from its title lines, if it says. */
  statedRange: { from: string; to: string } | null;
}

export function readFiles(
  files: { name: string; text: string }[],
  maxRows: number,
  mode: "sales" | "leads",
): ParsedInput {
  const ads: AdRow[] = [];
  const ga4: Ga4Row[] = [];
  let hasGa4 = false;
  const platforms = new Set<Platform>();
  const notes: string[] = [];
  let stated: { from: string; to: string } | null = null;

  for (const f of files) {
    const name = cleanText(f.name, 60);
    const t = parseCsv(f.text, maxRows, name);
    if (t.duplicates > 0) {
      notes.push(
        `${name} had ${t.duplicates} exact repeated ${t.duplicates === 1 ? "row" : "rows"}, left out so nothing is counted twice. Check the export.`,
      );
    }
    const campaignCol = pick(t, "campaign", "campaign_name");
    const metaSpend = pick(t, "spend_inr", "amount_spent", "amount_spent_inr", "spend");
    const googleCost = pick(t, "cost_inr", "cost");
    const dateCol = pick(t, "date", "day", "reporting_starts");

    const isAds = !!campaignCol && !!(metaSpend || googleCost);
    const isGa4 = !!pick(t, "sessions") && !campaignCol;
    if ((isAds || isGa4) && !dateCol)
      throw new InputError(`${name}: needs a daily "date" column. Export with a daily breakdown.`);

    if (isAds && dateCol) {
      const platform: Platform = metaSpend ? "Meta" : "Google";
      if (platforms.has(platform))
        throw new InputError(`Two ${platform} files were uploaded. Upload one per platform.`);
      platforms.add(platform);
      for (const l of t.preamble) stated ??= statedRange(l);
      const spendCol = (metaSpend ?? googleCost)!;
      const convCol =
        mode === "leads"
          ? pick(t, "leads", "results", "conversions", "all_conversions")
          : pick(t, "purchases", "website_purchases", "conversions", "results");
      const valueCol = pick(
        t,
        "purchase_value_inr",
        "purchases_conversion_value",
        "conv_value_inr",
        "conversion_value",
        "conv_value",
      );
      if (!convCol)
        throw new InputError(
          `${name}: no ${mode === "leads" ? "leads/conversions" : "purchases/conversions"} column found, so add that column to the export, or change the client goal.`,
        );
      t.rows.forEach((r, i) => {
        const where = `${name} row ${t.rowLines[i]}`;
        const spend = num(r[spendCol], where);
        if (spend === null) throw new InputError(`${where}: spend is blank, so fill it in, with 0 if nothing was spent.`);
        if (spend < 0) throw new InputError(`${where}: spend can't be negative, so correct it in the file.`);
        ads.push({
          platform,
          date: date(r[dateCol], where),
          campaign: cleanText(r[campaignCol!] || "(no name)"),
          spend,
          clicks: num(r[pick(t, "clicks", "link_clicks") ?? ""], where),
          impressions: num(r[pick(t, "impressions", "impr") ?? ""], where),
          conversions: num(r[convCol], where),
          value: valueCol ? num(r[valueCol], where) : null,
        });
      });
      checkTotal(t, spendCol, name, notes);
    } else if (isGa4 && dateCol) {
      if (hasGa4) throw new InputError("Two GA4 files were uploaded. Upload one.");
      hasGa4 = true;
      const purch = pick(t, "purchases", "transactions", "ecommerce_purchases");
      const rev = pick(t, "revenue_inr", "purchase_revenue", "total_revenue", "revenue");
      const leads = pick(t, "form_submits", "leads", "generate_lead", "key_events", "conversions");
      t.rows.forEach((r, i) => {
        const where = `${name} row ${t.rowLines[i]}`;
        ga4.push({
          date: date(r[dateCol], where),
          sessions: num(r["sessions"], where),
          purchases: purch ? num(r[purch], where) : null,
          revenue: rev ? num(r[rev], where) : null,
          leads: leads ? num(r[leads], where) : null,
        });
      });
    } else {
      throw new InputError(
        `${name}: I can't tell what this file is. Use a Meta Ads export (campaign + spend), a Google Ads export (campaign + cost) or a GA4 export (date + sessions).`,
      );
    }
  }

  if (ads.length === 0) throw new InputError("Upload at least one ad export (Meta or Google), with a daily breakdown.");
  return { ads, ga4, hasGa4, platforms: [...platforms], notes, statedRange: stated };
}

/**
 * Google Ads ends an export with its own "Total: Account" row. The rows we read should add up to it;
 * if they don't, the export is cut short or filtered, and a person should look before trusting it.
 */
function checkTotal(t: Table, spendCol: string, name: string, notes: string[]) {
  const first = Object.keys(t.totals[0] ?? {})[0];
  const total = t.totals.find((r) => /account/i.test(Object.values(r).slice(0, 2).join(" "))) ?? t.totals[0];
  if (!total || !first) return;
  let stated: number | null;
  try {
    stated = num(total[spendCol], `${name} total row`);
  } catch {
    return;
  }
  if (stated === null) return;
  const counted = t.rows.reduce((a, r) => a + (Number((r[spendCol] ?? "").replace(/[₹,\s]/g, "")) || 0), 0);
  if (Math.abs(stated - counted) > 1) {
    notes.push(
      `${name}: the export's own total spend (${inr(stated)}) doesn't match its rows (${inr(counted)}). Check the export isn't cut short or filtered.`,
    );
  }
}
