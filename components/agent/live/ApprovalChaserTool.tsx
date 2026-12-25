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
  output: unknown;
  meta: { ms: number; summarySource: "ai" | "template"; agentVersion: string };
};
type Result = (Ok & { seconds: number; mode: Mode }) | { ok: false; error: string };
type Mode = "tracker" | "log";
type TextFile = { name: string; text: string };

const UPLOADS = {
  extensions: [".csv", ".txt", ".json"],
  maxFiles: 2,
  maxFileBytes: 500_000,
  maxTotalBytes: 800_000,
};
const NEEDS_TRACKER = "Upload the tracker .csv too, the chats file is optional.";
const MAX_LOG = 512_000;
const SAMPLE_MANAGER = "Meera Krishnan";
const SAMPLES = {
  normal: {
    label: "A normal day (8 items)",
    dir: "case-1-daily-run",
    chats: false,
    announce: "Sample loaded: a made-up agency's tracker with 8 approvals, on Friday 18 December 2026.",
  },
  stop: {
    label: "A client said stop",
    dir: "case-2-edge-client-said-stop",
    chats: true,
    announce: "Sample loaded: a made-up tracker and recent chats, where one client asked to wait and one to stop.",
  },
} as const;
const SAMPLE_DAY = "2026-12-18"; // the tracker samples are set on Fri 18 Dec 2026
const LOG_SAMPLE = { url: "/samples/approval-chaser/approvals.json", owner: "Priya Thomas" };

const noSubscribe = () => () => {};

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ApprovalChaserTool({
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
  const [mode, setMode] = useState<Mode>("tracker");
  const [tracker, setTracker] = useState<TextFile | null>(null);
  const [chats, setChats] = useState<TextFile | null>(null);
  const [log, setLog] = useState("");
  // The visitor's own date by default; empty on the server so both renders agree.
  const localDate = useSyncExternalStore(noSubscribe, localToday, () => "");
  const [pickedDay, setToday] = useState<string | null>(null);
  const today = pickedDay ?? localDate;
  const [settings, setSettings] = useSavedSettings("approval-chaser", defaults);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [announce, setAnnounce] = useState("");
  const [copied, setCopied] = useState<"" | "report" | "json">("");
  const heading = useRef<HTMLHeadingElement>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const manager = typeof settings.accountManager === "string" ? settings.accountManager : "";
  const ruleFields = fields.filter((f) => f.key !== "accountManager");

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

  async function fetchText(url: string) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    return res.text();
  }

  /** The settings with the sample's approver, unless the visitor has typed a name of their own. */
  const named = (name: string): Settings =>
    manager.trim() && manager !== defaults.accountManager ? settings : { ...settings, accountManager: name };

  async function loadSample(k: keyof typeof SAMPLES) {
    const s = SAMPLES[k];
    try {
      const base = `/samples/approval-chaser/${s.dir}/`;
      const [t, c] = await Promise.all([
        fetchText(base + "approvals_tracker.csv"),
        s.chats ? fetchText(base + "recent_threads.txt") : Promise.resolve(null),
      ]);
      const next = named(SAMPLE_MANAGER);
      setTracker({ name: "approvals_tracker.csv", text: t });
      setChats(c === null ? null : { name: "recent_threads.txt", text: c });
      setToday(SAMPLE_DAY);
      setSettings(next);
      setMode("tracker");
      setResult(null);
      setAnnounce(s.announce);
      return { tracker: t, threads: c ?? undefined, today: SAMPLE_DAY, settings: next };
    } catch {
      showError("The sample didn't load, so check your connection and try again.");
    }
  }

  async function loadLogSample() {
    try {
      setLog(await fetchText(LOG_SAMPLE.url));
      setSettings(named(LOG_SAMPLE.owner));
      setMode("log");
      setResult(null);
      setAnnounce("Sample loaded: a made-up agency's approval log, as of Monday 23 November 2026 at 10 AM.");
    } catch {
      showError("The sample didn't load, so check your connection and try again.");
    }
  }

  /** Any box takes any of the files: each goes where its type belongs. */
  async function addFiles(list: File[]) {
    try {
      const read = await readUploads(list, UPLOADS);
      const of = (end: string) => read.filter((f) => f.name.toLowerCase().endsWith(end));
      if ([".csv", ".txt", ".json"].some((x) => of(x).length > 1))
        return showError("There are two files of the same kind, so add one tracker and, if you like, one chats file.");
      const [csv, txt, json] = [of(".csv")[0], of(".txt")[0], of(".json")[0]];
      setResult(null);
      if (json) {
        setLog(json.text);
        setMode("log");
      }
      if (csv) {
        setTracker(csv);
        setMode("tracker");
      }
      if (txt) setChats(txt);
      setAnnounce(
        `${read.map((f) => f.name).join(", ")} loaded.${txt && !csv && !tracker && !json ? ` ${NEEDS_TRACKER}` : ""}`,
      );
    } catch (e) {
      showError(e instanceof UploadError ? e.message : "That file couldn't be read, so try adding it again.");
    }
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "tracker") {
      if (!tracker) 
        return showError(
          chats
            ? NEEDS_TRACKER
            : "There's no tracker yet, so add your approvals tracker (.csv) or press Try with sample.",
        );
      if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) 
        return showError("Today's date is missing, so pick it under Today's date.");
      await execute("tracker", { tracker: tracker.text, threads: chats?.text, today, settings });
    } else {
      if (!log.trim()) return showError("There's no approval log yet, so paste one or load the sample log.");
      if (log.length > MAX_LOG) return showError("The approval log is larger than 512 KB, so export only the open items.");
      await execute("log", { log, context: { owner: manager } });
    }
  }

  async function trySample() {
    if (busy) return;
    const body = await loadSample("normal");
    if (body) await execute("tracker", body);
  }

  async function execute(mode: Mode, body: unknown) {
    if (busy) return;
    setBusy(true);
    setResult(null);
    setAnnounce("Checking the approvals…");
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30_000);
    const started = performance.now();
    try {
      const res = await fetch("/api/agents/approval-chaser", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
      const data = (await res.json().catch(() => null)) as Ok | { ok: false; error: string } | null;
      if (!data) return showError("Something went wrong on our side and nothing was saved, so try again in a minute.");
      if (!data.ok) return showError(data.error);
      setResult({ ...data, seconds: (performance.now() - started) / 1000, mode });
      setAnnounce(
        data.status === "draft"
          ? "Draft ready to review."
          : `Draft ready. ${data.needsHuman.length} ${data.needsHuman.length === 1 ? "item needs" : "items need"} a human.`,
      );
    } catch {
      showError("The agent didn't answer, so check your connection and try again.");
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  async function copy(what: "report" | "json") {
    if (!result?.ok) return;
    try {
      await navigator.clipboard.writeText(what === "report" ? result.report : JSON.stringify(result.output, null, 2));
      setCopied(what);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("");
    }
  }

  const using =
    mode === "tracker"
      ? tracker
        ? `Checking ${tracker.name}${chats ? ` and ${chats.name}` : ""}.`
        : chats
          ? `${chats.name} added. ${NEEDS_TRACKER}`
          : "No tracker added yet."
      : log.trim()
        ? "Checking the JSON approval log."
        : "No approval log added yet.";

  return (
    <>
      <HowItWorks
        give="your approvals tracker (.csv) and, if you like, recent client chats (.txt)."
        does="the checking: who to nudge today, who to leave alone, and who needs a call."
        get="a decision for every item and polite nudges, as drafts for you to approve."
        busy={busy}
        onSample={trySample}
      />
      <div className={styles.grid}>
        <form className={`tb-clip ${styles.panel}`} onSubmit={run} noValidate>
          <p className={styles.step}>1 · Add your approvals tracker</p>
          <div className={styles.samples}>
            <span className={styles.samplesLabel}>No tracker to hand? Try a made-up agency:</span>
            <button type="button" className="btn btn-yellow btn-sm tb-btn" onClick={() => loadSample("normal")}>
              {SAMPLES.normal.label}
            </button>
            <button type="button" className="btn btn-yellow btn-sm tb-btn" onClick={() => loadSample("stop")}>
              {SAMPLES.stop.label}
            </button>
          </div>

          <FileDrop
            extensions={[".csv", ".txt"]}
            multiple
            title={mode === "tracker" && tracker ? tracker.name : "Choose the tracker (.csv)"}
            hintId={id("tracker-hint")}
            hint="Columns: item_id, client, contact, item, sent_to_client, status. Optional: channel, last_nudge, nudge_count, blocks, notes. A .zip with the tracker and chats works too. Read once and thrown away, never stored."
            onFiles={addFiles}
          />
          <p>
            <a href="/samples/approval-chaser/case-1-daily-run/approvals_tracker.csv" download>
              Download the sample tracker
            </a>{" "}
            to see the format.
          </p>

          <FileDrop
            extensions={[".txt"]}
            title={chats ? chats.name : "Recent client chats (.txt, optional)"}
            hintId={id("chats-hint")}
            hint="Copied WhatsApp or email threads, so the agent respects “please wait till Monday” or “stop messaging me”. Only the client's own lines count."
            onFiles={addFiles}
          />
          {chats && (
            <button type="button" className="btn btn-line btn-sm tb-btn" onClick={() => setChats(null)}>
              Remove the chats
            </button>
          )}

          <details className={styles.more}>
            <summary>Have a JSON approval log instead?</summary>
            <p className={styles.rulesNote}>
              A log of every message per item (time, channel, who wrote it). The agent reads each reply itself and uses
              fixed rules: a nudge after 48 working hours, at most three.
            </p>
            <div className={styles.samples}>
              <button type="button" className="btn btn-line btn-sm tb-btn" onClick={loadLogSample}>
                Sample log, Monday 10 AM
              </button>
            </div>
            <FileDrop
              extensions={[".json"]}
              title="Choose a .json approval log"
              hintId={id("log-hint")}
              onFiles={addFiles}
            />
            <div className="field-wrap">
              <label className="field-label" htmlFor={id("log")}>
                Or paste the log (JSON)
              </label>
              <textarea
                id={id("log")}
                className={`field ${styles.code}`}
                rows={6}
                value={log}
                onChange={(e) => {
                  setLog(e.target.value);
                  setMode(e.target.value.trim() ? "log" : "tracker");
                }}
                spellCheck={false}
                maxLength={MAX_LOG}
              />
            </div>
          </details>

          <p className={styles.step}>2 · Today, and who signs off</p>
          <div className={styles.row}>
            <div className="field-wrap">
              <label className="field-label" htmlFor={id("today")}>
                Today&apos;s date
              </label>
              <input
                id={id("today")}
                className="field"
                type="date"
                value={today}
                onChange={(e) => setToday(e.target.value)}
                aria-describedby={id("today-hint")}
              />
              <span id={id("today-hint")} className="field-hint">
                Days pending count to this date.
              </span>
            </div>
            <div className="field-wrap">
              <label className="field-label" htmlFor={id("owner")}>
                Who approves the nudges
              </label>
              <input
                id={id("owner")}
                className="field"
                value={manager}
                onChange={(e) => setSettings({ ...settings, accountManager: e.target.value })}
                maxLength={60}
                autoComplete="name"
                aria-describedby={id("owner-hint")}
              />
              <span id={id("owner-hint")} className="field-hint">
                Escalations go to them too.
              </span>
            </div>
          </div>

          <SettingsPanel
            fields={ruleFields}
            value={settings}
            onChange={setSettings}
            defaults={defaults}
            note="They apply to tracker runs."
          />

          <p className={styles.using} aria-live="polite">
            {using}
          </p>
          <button className={`btn btn-red tb-btn ${styles.go}`} type="submit" disabled={busy} aria-busy={busy}>
            {busy ? "Checking the approvals…" : "Decide today's nudges"}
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
              Today&apos;s decisions and draft nudges appear here. Nothing goes to any client: a person reads and approves
              each nudge first.
            </p>
          )}
          {busy && <div className={styles.skeleton} aria-hidden="true" />}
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
                  <dd>{result.seconds < 1 ? "Under 1 second" : `${result.seconds.toFixed(1)} seconds`}</dd>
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
                      : `${result.needsHuman.length} ${result.needsHuman.length === 1 ? "item needs" : "items need"} a human`}
                  </dd>
                </div>
              </dl>
              <ReportView text={result.report} headingRef={heading} />
              <p className={styles.source}>
                {result.mode === "tracker"
                  ? result.meta.summarySource === "ai"
                    ? "Nudge wording polished by the AI and checked against your rules (length, names, no new numbers)."
                    : "Nudges written from fixed templates."
                  : result.meta.summarySource === "ai"
                    ? "Replies the rules couldn't read were read by the AI; any approval it read is listed for you to confirm."
                    : "Every reply was read by fixed rules."}{" "}
                Every decision is made in code. Approval Chaser v{result.meta.agentVersion}.
              </p>
              <div className={styles.copyRow}>
                <button type="button" className="btn btn-line btn-sm tb-btn" onClick={() => copy("report")}>
                  {copied === "report" ? "Copied" : "Copy the draft"}
                </button>
                <button type="button" className="btn btn-line btn-sm tb-btn" onClick={() => copy("json")}>
                  {copied === "json" ? "Copied" : "Copy the decisions (JSON)"}
                </button>
              </div>
              <span className="sr-only" aria-live="polite">
                {copied ? `${copied === "json" ? "Decisions" : "Draft"} copied` : ""}
              </span>
            </>
          )}
        </section>
      </div>
    </>
  );
}
