"use client";

import { useSyncExternalStore } from "react";

/*
 * Tiny client store shared by the islands on the page (no context provider needed):
 *   picked   agent ids on the proof list, saved in localStorage and synced across tabs
 *   selected agent shown in the catalogue's detail panel
 *   job      the lead form's "which job" text (the hero's "Prove it" fills it)
 *   openReq  bumps when something outside the catalogue asks it to show the detail sheet
 */

export type ProofState = {
  picked: readonly string[];
  selected: string;
  job: string;
  openReq: number;
};

const STORAGE_KEY = "pw:picks";
const MAX_PICKS = 60;

const initial: ProofState = { picked: [], selected: "report-runner", job: "", openReq: 0 };

let state: ProofState = initial;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function set(patch: Partial<ProofState>) {
  state = { ...state, ...patch };
  emit();
}

function readPicks(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const v: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((x): x is string => typeof x === "string" && /^[a-z0-9-]{1,64}$/.test(x)))].slice(0, MAX_PICKS);
  } catch {
    return [];
  }
}

function savePicks(picked: readonly string[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(picked));
  } catch {
    // Private mode or storage full: the list still works for this visit.
  }
}

function onStorage(e: StorageEvent) {
  if (e.key === STORAGE_KEY) set({ picked: readPicks() });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!hydrated && typeof window !== "undefined") {
    hydrated = true;
    const picked = readPicks();
    if (picked.length) queueMicrotask(() => set({ picked }));
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;
const getServerSnapshot = () => initial;

export function useProofStore<T>(select: (s: ProofState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(getSnapshot()),
    () => select(getServerSnapshot()),
  );
}

export const proofActions = {
  togglePick(id: string) {
    const has = state.picked.includes(id);
    const picked = has ? state.picked.filter((x) => x !== id) : [...state.picked, id].slice(0, MAX_PICKS);
    set({ picked });
    savePicks(picked);
  },
  addPick(id: string) {
    if (state.picked.includes(id)) return;
    const picked = [...state.picked, id].slice(0, MAX_PICKS);
    set({ picked });
    savePicks(picked);
  },
  removePick(id: string) {
    const picked = state.picked.filter((x) => x !== id);
    set({ picked });
    savePicks(picked);
  },
  clearPicks() {
    set({ picked: [] });
    savePicks([]);
  },
  /** Select an agent in the catalogue. `open` also asks for the detail sheet on small screens. */
  select(id: string, open = false) {
    set({ selected: id, openReq: open ? state.openReq + 1 : state.openReq });
  },
  setJob(job: string) {
    set({ job });
  },
};
