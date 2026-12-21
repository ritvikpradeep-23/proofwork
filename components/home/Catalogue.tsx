"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AddToProofButton } from "@/components/agent/AddToProofButton";
import { Chip } from "@/components/ui/Chip";
import { useProofStore } from "@/lib/proof-store";
import styles from "./Catalogue.module.css";

export type CatalogueAgent = {
  id: string;
  niche: string;
  name: string;
  job: string;
  in: string;
  out: string;
  proof: string;
  hrs: number;
  /** True when the agent actually runs on the site (lib/live-agents/registry.ts). */
  live?: boolean;
};

type NicheLite = { id: string; name: string; short: string };

const FIRST_PAGE = 12;
/** The design's tilts, repeated across the grid. */
const ROTS = ["-1.2deg", "0.8deg", "-0.5deg", "1.4deg", "-1.6deg", "0.4deg"];

/* ── URL query (?niche=ca&q=invoice) as an external store ──────────────────────
 * The URL is the source of truth for the filters, so links can be shared. Reading it
 * through useSyncExternalStore keeps the server render (no query) and hydration in step,
 * then switches to the real query without an extra effect. */
const URL_EVENT = "pw:url";

function subscribeUrl(cb: () => void) {
  window.addEventListener("popstate", cb);
  window.addEventListener(URL_EVENT, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener(URL_EVENT, cb);
  };
}

function writeQuery(niche: string, q: string) {
  const url = new URL(window.location.href);
  if (niche && niche !== "all") url.searchParams.set("niche", niche);
  else url.searchParams.delete("niche");
  if (q.trim()) url.searchParams.set("q", q.trim());
  else url.searchParams.delete("q");
  if (url.href !== window.location.href) {
    // Keep Next's history state so back/forward still work with the App Router.
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(URL_EVENT));
  }
}

function matches(a: CatalogueAgent, q: string) {
  return `${a.name} ${a.job} ${a.in} ${a.out}`.toLowerCase().includes(q);
}

/** "Help wanted": search, industry chips and the agents as taped-up clippings. */
export function Catalogue({ agents, niches }: { agents: CatalogueAgent[]; niches: NicheLite[] }) {
  const search = useSyncExternalStore(
    subscribeUrl,
    () => window.location.search,
    () => "",
  );
  const params = new URLSearchParams(search);
  const nicheParam = params.get("niche") ?? "all";
  const niche = niches.some((n) => n.id === nicheParam) ? nicheParam : "all";
  const urlQ = params.get("q") ?? "";

  // What the visitor is typing. null = not typed yet, so show the URL's value.
  const [draft, setDraft] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const qText = draft ?? urlQ;
  const q = qText.trim().toLowerCase();
  const picked = useProofStore((s) => s.picked);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const nicheById = new Map(niches.map((n) => [n.id, n]));
  const matched = agents.filter((a) => (niche === "all" || a.niche === niche) && (!q || matches(a, q)));
  const limited = !showAll && niche === "all" && !q;
  const shown = limited ? matched.slice(0, FIRST_PAGE) : matched;

  const resultLine = limited
    ? `Showing ${FIRST_PAGE} of ${matched.length} agents`
    : `${matched.length} ${matched.length === 1 ? "agent" : "agents"}${niche === "all" ? "" : ` for ${nicheById.get(niche)?.name ?? ""}`}${q ? ` matching “${qText.trim()}”` : ""}`;

  useEffect(
    () => () => {
      if (debounce.current) clearTimeout(debounce.current);
    },
    [],
  );

  function onSearch(value: string) {
    setDraft(value);
    if (debounce.current) clearTimeout(debounce.current);
    // Debounced: Safari throttles replaceState if it's called on every keystroke.
    debounce.current = setTimeout(() => writeQuery(niche, value), 250);
  }

  function onShowAll() {
    setShowAll(true);
    const next = matched[FIRST_PAGE];
    if (next) requestAnimationFrame(() => document.getElementById(`card-${next.id}`)?.focus());
  }

  return (
    <section id="wanted" className={`wrap ${styles.section}`} aria-labelledby="wanted-title">
      {/* Old links to #agents still land here. */}
      <span id="agents" aria-hidden="true" />
      <div className="sec-head">
        <h2 id="wanted-title" className="tb-x h-sec">
          Help wanted
        </h2>
        <div className={`field-wrap ${styles.search}`}>
          <label htmlFor="agent-search" className="field-label">
            Search {agents.length} agents
          </label>
          <input
            id="agent-search"
            className="field"
            type="search"
            value={qText}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="invoices, WhatsApp, reviews…"
            autoComplete="off"
            enterKeyHint="search"
          />
        </div>
      </div>

      <div className={styles.chips} role="group" aria-label="Filter by industry">
        <Chip
          className="tb-btn"
          pressed={niche === "all"}
          count={agents.length}
          onClick={() => writeQuery("all", qText)}
        >
          All
        </Chip>
        {niches.map((n) => (
          <Chip
            key={n.id}
            className="tb-btn"
            pressed={niche === n.id}
            count={agents.filter((a) => a.niche === n.id).length}
            onClick={() => writeQuery(n.id, qText)}
            title={n.name}
          >
            {n.short}
          </Chip>
        ))}
      </div>

      <p className={styles.result} role="status">
        {resultLine}
      </p>

      {shown.length > 0 && (
        <ul className={styles.grid}>
          {shown.map((a, i) => {
            const on = picked.includes(a.id);
            return (
              <li
                key={a.id}
                className={`tb-clip ${styles.card} ${on ? styles.on : ""}`}
                style={{ "--rot": ROTS[i % ROTS.length], "--tape": `${i % 2 ? 4 : -3}deg` } as React.CSSProperties}
              >
                <span className="tape" aria-hidden="true" />
                <p className="kicker">Wanted by {nicheById.get(a.niche)?.short}</p>
                <h3 className={`tb-x ${styles.name}`}>
                  <Link id={`card-${a.id}`} href={`/agents/${a.id}`} prefetch={false}>
                    {a.name}
                  </Link>
                </h3>
                <p className={styles.job}>{a.job}</p>
                <p className={styles.proof}>Proof: {a.proof}</p>
                {a.live && (
                  <Link href={`/agents/${a.id}#try`} prefetch={false} className={styles.live}>
                    Live: try it now<span className="sr-only">: {a.name}</span>
                  </Link>
                )}
                <div className={styles.foot}>
                  <span className={styles.hrs}>~{a.hrs}h a week back</span>
                  <AddToProofButton id={a.id} name={a.name} />
                </div>
                {on && (
                  <span className={`stamp ${styles.hired}`} aria-hidden="true">
                    Hired!
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {matched.length === 0 && <p className={styles.empty}>No agent for that yet. Tip us off and we might build it.</p>}

      {limited && matched.length > FIRST_PAGE && (
        <div className={styles.more}>
          <button type="button" className="btn btn-yellow tb-btn" onClick={onShowAll}>
            Turn over: all {matched.length} agents
          </button>
        </div>
      )}
    </section>
  );
}
