"use client";

import { useId, useState, useSyncExternalStore } from "react";
import type { SettingField } from "@/lib/live-agents/types";
import { readUploads, UploadError } from "@/lib/live-agents/uploads";
import { DraftPanel } from "./DraftPanel";
import { FileDrop } from "./FileDrop";
import { HowItWorks } from "./HowItWorks";
import styles from "./ReportRunnerTool.module.css";
import { SettingsPanel, useSavedSettings, type Settings } from "./SettingsPanel";
import { useAgentRun } from "./useAgentRun";

const MAX_NOTES = 300_000;
const UPLOADS = { extensions: [".txt", ".md"], maxFiles: 3, maxFileBytes: 200_000, maxTotalBytes: MAX_NOTES };
const SAMPLE_NAME = "Meera Krishnan";
const WORKING = "Reading the notes and writing the recap. This takes up to a minute.";
const SAMPLES = {
  call: {
    label: "A client call transcript",
    path: "/samples/meeting-recapper/client_call.txt",
    day: "2026-12-15",
    announce: "Sample loaded: a made-up 24-minute client call on 15 December 2026.",
  },
  rough: {
    label: "Rough typed notes",
    path: "/samples/meeting-recapper/rough_notes.md",
    day: "2026-12-16",
    announce: "Sample loaded: made-up rough notes typed on 16 December 2026.",
  },
} as const;

const noSubscribe = () => () => {};
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function MeetingRecapperTool({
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
  const [settings, setSettings] = useSavedSettings("meeting-recapper", defaults);
  const agent = useAgentRun("meeting-recapper");
  const signOff = typeof settings.signOff === "string" ? settings.signOff : "";

  async function loadSample(k: keyof typeof SAMPLES) {
    const s = SAMPLES[k];
    try {
      const res = await fetch(s.path);
      if (!res.ok) throw new Error(String(res.status));
      const text = await res.text();
      // A name the visitor typed is kept; the plain default makes way for the sample's.
      const next =
        signOff.trim() && signOff !== defaults.signOff ? settings : { ...settings, signOff: SAMPLE_NAME };
      setNotes(text);
      setDay(s.day);
      setSettings(next);
      agent.changed(s.announce);
      return { notes: text, callDate: s.day, settings: next };
    } catch {
      agent.showError("The sample didn't load, so check your connection and try again.");
    }
  }

  async function addFiles(list: File[]) {
    try {
      const read = await readUploads(list, UPLOADS);
      const next = [...(notes.trim() ? [notes] : []), ...read.map((f) => f.text)].join("\n\n");
      if (next.length > MAX_NOTES)
        return agent.showError("That would take the notes past 300 KB, so use one call's notes at a time.");
      setNotes(next);
      agent.changed(`${read.map((f) => f.name).join(", ")} added to the notes.`);
    } catch (e) {
      agent.showError(e instanceof UploadError ? e.message : "That file couldn't be read, so try adding it again.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (notes.trim().length < 40)
      return agent.showError(
        "There are no notes to read yet, so paste a few lines from the call or press Try with sample.",
      );
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day))
      return agent.showError("The date of the call is missing, so pick it under Date of the call.");
    await agent.run({ notes, callDate: day, settings }, WORKING);
  }

  async function trySample() {
    if (agent.busy) return;
    const body = await loadSample("call");
    if (body) await agent.run(body, WORKING);
  }

  return (
    <>
      <HowItWorks
        give="the notes or transcript of a client call, and its date."
        does="the sorting into decisions, action items and open questions, and checks each one against the notes."
        get="a recap email and a to-do list for your team, as a draft for you to approve."
        busy={agent.busy}
        onSample={trySample}
      />
      <div className={styles.grid}>
        <form className={`tb-clip ${styles.panel}`} onSubmit={submit} noValidate>
          <p className={styles.step}>1 · Add the call notes</p>
          <div className={styles.samples}>
            <span className={styles.samplesLabel}>No call to hand? Load a made-up one:</span>
            {(Object.keys(SAMPLES) as (keyof typeof SAMPLES)[]).map((k) => (
              <button
                key={k}
                type="button"
                className="btn btn-yellow btn-sm tb-btn"
                onClick={() => loadSample(k)}
                disabled={agent.busy}
              >
                {SAMPLES[k].label}
              </button>
            ))}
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
              Lines like &ldquo;Meera: I&apos;ll send it&rdquo; tell the agent who owns what. Read once and thrown away,
              never stored.
            </span>
          </div>
          <FileDrop
            extensions={UPLOADS.extensions}
            multiple
            title="Or add a file (.txt, .md or .zip)"
            hint="It's added to the notes above."
            hintId={id("file-hint")}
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
              <label className="field-label" htmlFor={id("sign")}>
                Who approves and signs the email
              </label>
              <input
                id={id("sign")}
                className="field"
                value={signOff}
                onChange={(e) => setSettings({ ...settings, signOff: e.target.value })}
                maxLength={60}
                autoComplete="name"
              />
            </div>
          </div>

          <SettingsPanel
            fields={fields.filter((f) => f.key !== "signOff")}
            value={settings}
            onChange={setSettings}
            defaults={defaults}
            note="Set the tone and length of the email."
          />

          <button
            className={`btn btn-red tb-btn ${styles.go}`}
            type="submit"
            disabled={agent.busy}
            aria-busy={agent.busy}
          >
            {agent.busy ? "Writing the recap…" : "Write the recap"}
          </button>
        </form>

        <DraftPanel
          id={id("out-title")}
          run={agent}
          teamTime={`~${teamMinutes} minutes`}
          empty="Your recap appears here. Action items without an owner say [ASK], and anything that was only a “maybe” is listed as an open question."
          working={WORKING}
          source={({ ai, dropped }) =>
            `${
              ai
                ? `The AI proposed each line with a quote; code kept only what the notes support${dropped ? ` and removed ${dropped} that they don't` : ""}.`
                : "Pulled by fixed rules, word for word from the notes."
            } Meeting Recapper`
          }
        />
      </div>
    </>
  );
}
