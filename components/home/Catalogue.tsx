"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type TouchEvent } from "react";
import { AddToProofButton } from "@/components/agent/AddToProofButton";
import { Chip } from "@/components/ui/Chip";
import { Coin } from "@/components/ui/Coin";
import { initials } from "@/lib/format";
import { proofActions, useProofStore } from "@/lib/proof-store";
import { AgentDetail, type CatalogueAgent } from "./AgentDetail";
import styles from "./Catalogue.module.css";

type NicheLite = { id: string; name: string; short: string };

type Props = {
  agents: CatalogueAgent[];
  niches: NicheLite[];
  colours: Record<string, string>;
};

const FIRST_PAGE = 9;
const MOBILE = "(max-width: 1023px)";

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

export function Catalogue({ agents, niches, colours }: Props) {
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

  const selected = useProofStore((s) => s.selected);
  const openReq = useProofStore((s) => s.openReq);
  const sheet = useRef<HTMLDialogElement>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchY = useRef<number | null>(null);

  const nicheById = new Map(niches.map((n) => [n.id, n]));
  const matched = agents.filter((a) => (niche === "all" || a.niche === niche) && (!q || matches(a, q)));
  const limited = !showAll && niche === "all" && !q;
  const shown = limited ? matched.slice(0, FIRST_PAGE) : matched;
  const selAgent = agents.find((a) => a.id === selected) ?? agents[0]!;
  const selNiche = nicheById.get(selAgent.niche);

  const nicheLabel = niche === "all" ? "all industries" : (nicheById.get(niche)?.name ?? "");
  const resultLine = limited
    ? `Showing ${FIRST_PAGE} of ${matched.length} agents`
    : `${matched.length} ${matched.length === 1 ? "agent" : "agents"} in ${nicheLabel}${q ? ` matching “${qText.trim()}”` : ""}`;

  // A bench card asked for an agent: on small screens, open the sheet once the jump lands.
  useEffect(() => {
    if (openReq > 0 && window.matchMedia(MOBILE).matches) {
      const t = setTimeout(() => sheet.current?.showModal(), 350);
      return () => clearTimeout(t);
    }
  }, [openReq]);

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

  function pickNiche(id: string) {
    writeQuery(id, qText);
  }

  function openDetails(id: string) {
    proofActions.select(id);
    if (window.matchMedia(MOBILE).matches) sheet.current?.showModal();
  }

  function onShowAll() {
    setShowAll(true);
    const next = matched[FIRST_PAGE];
    if (next) requestAnimationFrame(() => document.getElementById(`card-${next.id}`)?.focus());
  }

  function onTouchStart(e: TouchEvent) {
    touchY.current = e.touches[0]?.clientY ?? null;
  }

  function onTouchEnd(e: TouchEvent) {
    const start = touchY.current;
    const end = e.changedTouches[0]?.clientY;
    touchY.current = null;
    const body = sheet.current?.querySelector(`.${styles.sheetBody}`);
    if (start != null && end != null && end - start > 80 && (!body || body.scrollTop <= 0)) sheet.current?.close();
  }

  return (
    <section id="agents" className={`wrap ${styles.section}`} aria-labelledby="agents-title">
      <div className={styles.head}>
        <div>
          <p className="eyebrow">The catalogue</p>
          <h2 id="agents-title" className="serif h-section" style={{ marginTop: 10 }}>
            Sixty agents. <em>One job each.</em>
          </h2>
        </div>
        <div className={styles.search}>
          <label htmlFor="agent-search" className="sm">
            Search agents
          </label>
          <input
            id="agent-search"
            className="field"
            type="search"
            value={qText}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Invoices, WhatsApp, reviews…"
            autoComplete="off"
            enterKeyHint="search"
          />
        </div>
      </div>

      <div className={styles.chips} role="group" aria-label="Filter by industry">
        <Chip pressed={niche === "all"} count={agents.length} onClick={() => pickNiche("all")}>
          All
        </Chip>
        {niches.map((n) => (
          <Chip
            key={n.id}
            pressed={niche === n.id}
            count={agents.filter((a) => a.niche === n.id).length}
            onClick={() => pickNiche(n.id)}
            title={n.name}
          >
            {n.short}
          </Chip>
        ))}
      </div>

      <div className={styles.layout}>
        <div className={styles.results}>
          <p className="sm" role="status" style={{ marginBottom: 14 }}>
            {resultLine}
          </p>
          {shown.length > 0 && (
            <ul className={styles.grid}>
              {shown.map((a) => {
                const isSel = a.id === selAgent.id;
                return (
                  <li key={a.id} className={`lift glass ${styles.card} ${isSel ? styles.sel : ""}`}>
                    <div className={styles.cardTop}>
                      <Coin gc={colours[a.niche]} size={52} fontSize={22}>
                        {initials(a.name)}
                      </Coin>
                      <div style={{ minWidth: 0 }}>
                        <h3 className={styles.cardName}>
                          <Link id={`card-${a.id}`} href={`/agents/${a.id}`} prefetch={false}>
                            {a.name}
                          </Link>
                        </h3>
                        <p className={`mono ${styles.cardMeta}`}>
                          {nicheById.get(a.niche)?.short} · ~{a.hrs}h/wk
                        </p>
                      </div>
                    </div>
                    <p className={styles.cardJob}>{a.job}</p>
                    <div className={styles.cardActions}>
                      <button
                        type="button"
                        className="btn2"
                        onClick={() => openDetails(a.id)}
                        aria-controls="agent-detail"
                      >
                        Details<span className="sr-only"> for {a.name}</span>
                      </button>
                      <AddToProofButton id={a.id} name={a.name} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {matched.length === 0 && (
            <p className={`glass ${styles.empty}`}>
              No agent does that yet. Tell us the job on a proof call and we may build it next.
            </p>
          )}
          {limited && matched.length > FIRST_PAGE && (
            <div className={styles.more}>
              <button type="button" className="btn2" onClick={onShowAll}>
                Show all {matched.length} agents
              </button>
            </div>
          )}
        </div>

        <aside id="agent-detail" className={`halo ${styles.aside}`} aria-label="Agent details">
          <div className={`glass gloss ${styles.panel}`}>
            <AgentDetail
              agent={selAgent}
              nicheName={selNiche?.short ?? ""}
              gc={colours[selAgent.niche] ?? "#A9C1FF"}
              titleId="agent-detail-title"
            />
          </div>
        </aside>
      </div>

      {/* Bottom sheet for phones and tablets. Native <dialog>: focus trap, Esc to close, inert page. */}
      <dialog
        ref={sheet}
        className={styles.sheet}
        aria-labelledby="agent-sheet-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className={`halo ${styles.sheetHalo}`}>
          <div className={`glass ${styles.sheetBody}`}>
            <div className={styles.grabber} aria-hidden="true" />
            <form method="dialog" className={styles.closeRow}>
              <button type="submit" className="btn2 icon-btn" aria-label="Close details">
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            </form>
            <AgentDetail
              agent={selAgent}
              nicheName={selNiche?.short ?? ""}
              gc={colours[selAgent.niche] ?? "#A9C1FF"}
              titleId="agent-sheet-title"
            />
          </div>
        </div>
      </dialog>
    </section>
  );
}
