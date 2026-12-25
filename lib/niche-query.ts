"use client";

import { useSyncExternalStore } from "react";

/* ── URL query (?niche=ca&q=invoice) as an external store ──────────────────────
 * The URL is the source of truth for the filters, so links can be shared, and Package deals and
 * Help wanted always show the same business. Reading it through useSyncExternalStore keeps the
 * server render (no query) and hydration in step, then switches to the real query without an
 * extra effect. */
const URL_EVENT = "pw:url";

function subscribeUrl(cb: () => void) {
  window.addEventListener("popstate", cb);
  window.addEventListener(URL_EVENT, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener(URL_EVENT, cb);
  };
}

function write(change: (params: URLSearchParams) => void) {
  const url = new URL(window.location.href);
  change(url.searchParams);
  if (url.href !== window.location.href) {
    // Keep Next's history state so back/forward still work with the App Router.
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(URL_EVENT));
  }
}

/** "all" shows every business. The search text is left alone. */
export function writeNiche(niche: string) {
  write((p) => (niche === "all" ? p.delete("niche") : p.set("niche", niche)));
}

export function writeSearch(q: string) {
  write((p) => (q.trim() ? p.set("q", q.trim()) : p.delete("q")));
}

/** The chosen business ("all" if none, or one we don't know) and the search text. */
export function useNicheQuery(niches: readonly { id: string }[]) {
  const search = useSyncExternalStore(
    subscribeUrl,
    () => window.location.search,
    () => "",
  );
  const params = new URLSearchParams(search);
  const id = params.get("niche") ?? "all";
  return { niche: niches.some((n) => n.id === id) ? id : "all", q: params.get("q") ?? "" };
}
