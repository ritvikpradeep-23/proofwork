"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { SettingField } from "@/lib/live-agents/types";
import styles from "./ReportRunnerTool.module.css";
import { ReportView } from "./ReportView";
import { SettingsPanel, useSavedSettings, type Settings } from "./SettingsPanel";

type Ok = {
  ok: true;
  status: "draft" | "needs_input";
  report: string;
  needsHuman: string[];
  dropped: { section: string; value: string; why: string }[];
  meta: { ms: number; agentVersion: string };
};
type Result = (Ok & { seconds: number }) | { ok: false; error: string };

const MAX_NOTES = 300_000;
const MAX_FILE = 200_000;
const SAMPLE_LEAD = "Meera Krishnan";
const SAMPLES = {
  clean: {
    label: "A clean kickoff call",
    path: "/samples/brief-builder/case-1-clean-call/kickoff_transcript.txt",
    day: "2026-12-15",
    announce: "Sample loaded: a made-up 32-minute kickoff call for a cold brew launch, on 15 December 2026.",
  },
  messy: {
    label: "Messy intern notes",
    path: "/samples/brief-builder/case-2-edge-messy-notes/intern_notes.txt",
    day: "2026-12-16",
    announce:
      "Sample loaded: made-up rough notes with two different deadlines and no budget, typed on 16 December 2026.",
  },
} as const;

const noSubscribe = () => () => {};
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function BriefBuilderTool({
  teamMinutes,
  fields,
  defaults,
  ready,
}: {
  teamMinutes: number;
  fields: SettingField[];
  defaults: Settings;
  /** False when the server has no Claude key: the tool explains instead of failing on each run. */
  ready: boolean;
}) {
  const uid = useId();
  const id = (s: string) => `${uid}-${s}`;
  const [notes, setNotes] = useState("");
  const localDate = useSyncExternalStore(noSubscribe, localToday, () => "");
  const [pickedDay, setDay] = useState<string | null>(null);
  const day = pickedDay ?? localDate;
  const [settings, setSettings] = useSavedSettings("brief-builder", defaults);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [announce, setAnnounce] = useState("");
  const [copied, setCopied] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const lead = typeof settings.accountLead === "string" ? settings.accountLead : "";
  const ruleFields = fields.filter((f) => f.key !== "accountLead");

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

  async function loadSample(k: keyof typeof SAMPLES) {
    const s = SAMPLES[k];
    try {
      const res = await fetch(s.path);
      if (!res.ok) throw new Error(String(res.status));
      setNotes(await res.text());
      setDay(s.day);
      if (!lead.trim()) setSettings({ ...settings, accountLead: SAMPLE_LEAD });
      setResult(null);
      setAnnounce(s.announce);
    } catch {
      showError("Couldn't load the sample. Check your connection and try again.");
    }
  }

  async function addFile(list: FileList | null) {
    const f = list?.[0];
    if (!f) return;
    if (!/\.(txt|md)$/i.test(f.name) || f.size > MAX_FILE)
      return showError(`${f.name.slice(0, 60)}: only a .txt or .md file under 200 KB.`);
    const text = await f.text();
    const next = (notes.trim() ? notes + "\n\n" : "") + text;
    if (next.length > MAX_NOTES) return showError("That would take the notes past 300 KB. Use one call's notes.");
    setNotes(next);
    setResult(null);
    setAnnounce(`${f.name.slice(0, 60)} added to the notes.`);
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!ready) return showError("Brief Builder isn't switched on on this site yet.");
    if (notes.trim().length < 80) return showError("Paste the kickoff notes or transcript first, or load a sample.");
    if (!lead.trim()) return showError("Add who approves the brief first.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return showError("Add the date of the call.");

    setBusy(true);
    setResult(null);
    setAnnounce("Reading the notes and writing the brief. This takes up to a minute.");
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 65_000);
    const started = performance.now();
    try {
      const res = await fetch("/api/agents/brief-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes, today: day, settings }),
        signal: ctl.signal,
      });
      const data = (await res.json().catch(() => null)) as Ok | { ok: false; error: string } | null;
      if (!data) return showError("Something went wrong on our side. Your notes were not saved.");
      if (!data.ok) return showError(data.error);
      setResult({ ...data, seconds: (performance.now() - started) / 1000 });
      setAnnounce(
        data.status === "draft"
          ? "Brief ready to review."
          : `Brief ready. ${data.needsHuman.length} ${data.needsHuman.length === 1 ? "point needs" : "points need"} a human.`,
      );
    } catch {
      showError("Couldn't reach the agent, or it took too long. Check your connection and try again.");
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  async function copy() {
    if (!result?.ok) return;
    try {
      await navigator.clipboard.writeText(result.report);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={styles.grid}>
      <form className={`tb-clip ${styles.panel}`} onSubmit={run} noValidate>
        {!ready && (
          <p className={styles.error} role="note">
            Brief Builder reads notes with Claude, and Claude isn&apos;t switched on on this site yet. You can look
            around, but runs won&apos;t work until it is.
          </p>
        )}
        <p className={styles.step}>1 · Add the kickoff notes</p>
        <div className={styles.samples}>
          <span className={styles.samplesLabel}>No call to hand? Try a made-up one:</span>
          <button type="button" className="btn btn-yellow btn-sm tb-btn" onClick={() => loadSample("clean")}>
            {SAMPLES.clean.label}
          </button>
          <button type="button" className="btn btn-yellow btn-sm tb-btn" onClick={() => loadSample("messy")}>
            {SAMPLES.messy.label}
          </button>
        </div>

        <div className="field-wrap">
          <label className="field-label" htmlFor={id("notes")}>
            Call transcript or notes
          </label>
          <textarea
            id={id("notes")}
            className="field"
            rows={10}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={MAX_NOTES}
            aria-describedby={id("notes-hint")}
          />
          <span id={id("notes-hint")} className="field-hint">
            A transcript, meeting notes or a WhatsApp summary. Read once and thrown away, never stored.
          </span>
        </div>
        <label className={styles.drop}>
          <input
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            className="sr-only"
            onChange={(e) => addFile(e.target.files)}
          />
          <strong>Or add a file (.txt or .md)</strong>
          <span>It&apos;s added to the notes above.</span>
        </label>

        <p className={styles.step}>2 · The call, and who signs off</p>
        <div className={styles.row}>
          <div className="field-wrap">
            <label className="field-label" htmlFor={id("day")}>
              Date of the call
            </label>
            <input
              id={id("day")}
              className="field"
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
              aria-describedby={id("day-hint")}
            />
            <span id={id("day-hint")} className="field-hint">
              So &ldquo;20 January&rdquo; gets the right year.
            </span>
          </div>
          <div className="field-wrap">
            <label className="field-label" htmlFor={id("lead")}>
              Who approves the brief
            </label>
            <input
              id={id("lead")}
              className="field"
              value={lead}
              onChange={(e) => setSettings({ ...settings, accountLead: e.target.value })}
              maxLength={60}
              required
              autoComplete="name"
            />
          </div>
        </div>

        <SettingsPanel
          fields={ruleFields}
          value={settings}
          onChange={setSettings}
          defaults={defaults}
          note="Pick the sections your brief template uses."
        />

        <button className={`btn btn-red tb-btn ${styles.go}`} type="submit" disabled={busy} aria-busy={busy}>
          {busy ? "Writing the brief…" : "Build the brief"}
        </button>
      </form>

      <section className={`tb-clip ${styles.out}`} aria-labelledby={id("out-title")}>
        <h3 id={id("out-title")} className={`tb-x ${styles.outTitle}`}>
          The draft
        </h3>
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
        {!result && !busy && (
          <p className={styles.empty}>
            Your brief appears here, with the quote behind every line. Anything the client didn&apos;t say is marked
            MISSING, and dates that disagree are shown side by side for you to settle.
          </p>
        )}
        {busy && (
          <>
            <p className={styles.empty}>Reading the notes. This takes up to a minute.</p>
            <div className={styles.skeleton} aria-hidden="true" />
          </>
        )}
        {result && !result.ok && (
          <p ref={errorBox} tabIndex={-1} role="alert" className={styles.error}>
            {result.error}
          </p>
        )}
        {result?.ok && (
          <>
            <dl className={styles.race}>
              <div>
                <dt>Agent</dt>
                <dd>{`${result.seconds.toFixed(0)} seconds`}</dd>
              </div>
              <div>
                <dt>By hand (estimate)</dt>
                <dd>~{teamMinutes} minutes</dd>
              </div>
              <div>
                <dt>Check</dt>
                <dd className={result.status === "draft" ? styles.ok : styles.warn}>
                  {result.status === "draft"
                    ? "Ready to review"
                    : `${result.needsHuman.length} ${result.needsHuman.length === 1 ? "point needs" : "points need"} a human`}
                </dd>
              </div>
            </dl>
            <ReportView text={result.report} headingRef={heading} />
            <p className={styles.source}>
              Claude read the notes and proposed each line with a quote; code kept only the lines the notes support
              {result.dropped.length ? ` and removed ${result.dropped.length} that they don't` : ""}. Brief Builder v
              {result.meta.agentVersion}.
            </p>
            <div className={styles.copyRow}>
              <button type="button" className="btn btn-line btn-sm tb-btn" onClick={copy}>
                {copied ? "Copied" : "Copy the brief"}
              </button>
            </div>
            <span className="sr-only" aria-live="polite">
              {copied ? "Brief copied" : ""}
            </span>
          </>
        )}
      </section>
    </div>
  );
}
