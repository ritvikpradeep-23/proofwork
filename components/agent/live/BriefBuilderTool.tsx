"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { SettingField } from "@/lib/live-agents/types";
import { readUploads, UploadError } from "@/lib/live-agents/uploads";
import { FileDrop } from "./FileDrop";
import { HowItWorks } from "./HowItWorks";
import styles from "./ReportRunnerTool.module.css";
import { ReportView } from "./ReportView";
import { SettingsPanel, useSavedSettings, type Settings } from "./SettingsPanel";

type Ok = {
  ok: true;
  status: "draft" | "needs_input";
  report: string;
  needsHuman: string[];
  dropped: { section: string; value: string; why: string }[];
  meta: { ms: number; agentVersion: string; summarySource: "ai" | "template" };
};
type Result = (Ok & { seconds: number }) | { ok: false; error: string };

const MAX_NOTES = 300_000;
const UPLOADS = { extensions: [".txt", ".md"], maxFiles: 3, maxFileBytes: 200_000, maxTotalBytes: MAX_NOTES };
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
}: {
  teamMinutes: number;
  fields: SettingField[];
  defaults: Settings;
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
      const text = await res.text();
      // A name the visitor typed is kept; the plain default makes way for the sample's.
      const next =
        lead.trim() && lead !== defaults.accountLead ? settings : { ...settings, accountLead: SAMPLE_LEAD };
      setNotes(text);
      setDay(s.day);
      setSettings(next);
      setResult(null);
      setAnnounce(s.announce);
      return { notes: text, day: s.day, settings: next };
    } catch {
      showError("The sample didn't load, so check your connection and try again.");
    }
  }

  async function addFiles(list: File[]) {
    try {
      const read = await readUploads(list, UPLOADS);
      const next = [...(notes.trim() ? [notes] : []), ...read.map((f) => f.text)].join("\n\n");
      if (next.length > MAX_NOTES)
        return showError("That would take the notes past 300 KB, so use one call's notes at a time.");
      setNotes(next);
      setResult(null);
      setAnnounce(`${read.map((f) => f.name).join(", ")} added to the notes.`);
    } catch (e) {
      showError(e instanceof UploadError ? e.message : "That file couldn't be read, so try adding it again.");
    }
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (notes.trim().length < 80)
      return showError("There are no notes to read yet, so paste a few lines from the call or press Try with sample.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day))
      return showError("The date of the call is missing, so pick it under Date of the call.");
    await execute({ notes, day, settings });
  }

  async function trySample() {
    if (busy) return;
    const s = await loadSample("clean");
    if (s) await execute(s);
  }

  async function execute({ notes, day, settings }: { notes: string; day: string; settings: Settings }) {
    if (busy) return;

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
      if (!data) return showError("Something went wrong on our side and your notes weren't saved, so try again in a minute.");
      if (!data.ok) return showError(data.error);
      setResult({ ...data, seconds: (performance.now() - started) / 1000 });
      setAnnounce(
        data.status === "draft"
          ? "Brief ready to review."
          : `Brief ready. ${data.needsHuman.length} ${data.needsHuman.length === 1 ? "point needs" : "points need"} a human.`,
      );
    } catch {
      showError("The agent didn't answer in time, so check your connection and try again.");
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
    <>
      <HowItWorks
        give="the notes or transcript of a kickoff call."
        does="the sorting, and keeps only lines the notes back up with a quote."
        get="a one-page creative brief, with gaps marked MISSING, as a draft for you to approve."
        busy={busy}
        onSample={trySample}
      />
      <div className={styles.grid}>
        <form className={`tb-clip ${styles.panel}`} onSubmit={run} noValidate>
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
          <FileDrop
            extensions={UPLOADS.extensions}
            multiple
            title="Or add a file (.txt, .md or .zip)"
            hintId={id("file-hint")}
            hint="It's added to the notes above."
            onFiles={addFiles}
          />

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
                  <dd>{result.seconds < 1 ? "Under 1 second" : `${result.seconds.toFixed(0)} seconds`}</dd>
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
                {result.meta.summarySource === "ai"
                  ? `The AI read the notes and proposed each line with a quote; code kept only the lines the notes support${result.dropped.length ? ` and removed ${result.dropped.length} that they don't` : ""}.`
                  : "Pulled by fixed rules, word for word from the notes."}{" "}
                Brief Builder v{result.meta.agentVersion}.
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
    </>
  );
}
