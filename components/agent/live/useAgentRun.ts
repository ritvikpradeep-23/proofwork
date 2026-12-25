"use client";

import { useEffect, useRef, useState } from "react";

/** What every JSON agent route sends back with a draft. */
export interface Draft {
  ok: true;
  status: "draft" | "needs_input";
  report: string;
  needsHuman: string[];
  dropped?: { why: string }[];
  csv?: string;
  meta: { ms: number; agentVersion: string; summarySource: "ai" | "template" };
}
export type RunResult = (Draft & { seconds: number }) | { ok: false; error: string };

/** Posts to an agent's route and keeps the result, the busy state and the screen-reader line. */
export function useAgentRun(agentId: string) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [announce, setAnnounce] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);

  // Move focus to whatever just appeared, so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (!result) return;
    if (result.ok) heading.current?.focus();
    else errorBox.current?.focus();
  }, [result]);

  function showError(error: string) {
    setResult({ ok: false, error });
    setAnnounce(error);
  }

  /** Clears the last draft, because what it was made from has changed. */
  function changed(message: string) {
    setResult(null);
    setAnnounce(message);
  }

  async function run(body: unknown, working: string) {
    if (busy) return;
    setBusy(true);
    changed(working);
    const started = performance.now();
    try {
      const res = await fetch(`/api/agents/${agentId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(65_000),
      });
      const data = (await res.json().catch(() => null)) as Draft | { ok: false; error: string } | null;
      if (!data) return showError("Something went wrong on our side and nothing was saved, so try again in a minute.");
      if (!data.ok) return showError(data.error);
      setResult({ ...data, seconds: (performance.now() - started) / 1000 });
      const n = data.needsHuman.length;
      setAnnounce(n ? `Draft ready. ${n} ${n === 1 ? "point needs" : "points need"} a human.` : "Draft ready to review.");
    } catch {
      showError("The agent didn't answer in time, so check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return { busy, result, announce, heading, errorBox, showError, changed, run };
}
