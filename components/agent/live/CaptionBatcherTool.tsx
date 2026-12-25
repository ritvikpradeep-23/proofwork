"use client";

import { useId, useState } from "react";
import type { SettingField } from "@/lib/live-agents/types";
import { readUploads, UploadError } from "@/lib/live-agents/uploads";
import { DraftPanel } from "./DraftPanel";
import { FileDrop } from "./FileDrop";
import { HowItWorks } from "./HowItWorks";
import styles from "./ReportRunnerTool.module.css";
import { SettingsPanel, useSavedSettings, type Settings } from "./SettingsPanel";
import { useAgentRun } from "./useAgentRun";

const MAX_RULES = 20_000;
const UPLOADS = { extensions: [".csv", ".txt"], maxFiles: 2, maxFileBytes: 200_000, maxTotalBytes: 220_000 };
const NEEDS_CALENDAR = "Upload the calendar .csv too, the brand rules are optional.";
const WORKING = "Writing and checking the captions. This takes up to a minute.";
const SAMPLE = "/samples/caption-batcher";
const SAMPLE_NAME = "Meera Krishnan";

export function CaptionBatcherTool({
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
  const [calendar, setCalendar] = useState<{ name: string; text: string } | null>(null);
  const [rules, setRules] = useState("");
  const [settings, setSettings] = useSavedSettings("caption-batcher", defaults);
  const agent = useAgentRun("caption-batcher");
  const approver = typeof settings.approver === "string" ? settings.approver : "";

  async function loadSample() {
    try {
      const get = async (name: string) => {
        const res = await fetch(`${SAMPLE}/${name}`);
        if (!res.ok) throw new Error(String(res.status));
        return res.text();
      };
      const [csv, text] = await Promise.all([get("content_calendar.csv"), get("brand_rules.txt")]);
      // A name the visitor typed is kept; the plain default makes way for the sample's.
      const next =
        approver.trim() && approver !== defaults.approver ? settings : { ...settings, approver: SAMPLE_NAME };
      setCalendar({ name: "content_calendar.csv", text: csv });
      setRules(text);
      setSettings(next);
      agent.changed("Sample loaded: six made-up January posts for a coffee brand, with its brand rules.");
      return { calendar: csv, rules: text, settings: next };
    } catch {
      agent.showError("The sample didn't load, so check your connection and try again.");
    }
  }

  /** A .csv is the calendar and a .txt is the brand rules, whichever box they're dropped on. */
  async function addFiles(list: File[]) {
    try {
      const read = await readUploads(list, UPLOADS);
      const csv = read.filter((f) => /\.csv$/i.test(f.name));
      const txt = read.filter((f) => /\.txt$/i.test(f.name));
      if (csv.length > 1 || txt.length > 1)
        return agent.showError("There are two files of the same kind, so add one calendar and one brand rules file.");
      if (txt[0] && txt[0].text.length > MAX_RULES)
        return agent.showError("The brand rules are longer than 20 KB, so keep only the rules.");
      if (csv[0]) setCalendar(csv[0]);
      if (txt[0]) setRules(txt[0].text);
      agent.changed(
        `${read.map((f) => f.name).join(", ")} loaded.${!csv[0] && !calendar ? ` ${NEEDS_CALENDAR}` : ""}`,
      );
    } catch (e) {
      agent.showError(e instanceof UploadError ? e.message : "That file couldn't be read, so try adding it again.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!calendar)
      return agent.showError(
        rules.trim()
          ? NEEDS_CALENDAR
          : "There's no calendar yet, so add your content calendar (.csv) or press Try with sample.",
      );
    await agent.run({ calendar: calendar.text, rules, settings }, WORKING);
  }

  async function trySample() {
    if (agent.busy) return;
    const body = await loadSample();
    if (body) await agent.run(body, WORKING);
  }

  return (
    <>
      <HowItWorks
        give="a content calendar (.csv) and your client's brand rules."
        does="the writing, then checks banned words, hashtags, platform limits and made-up offers in code."
        get="a caption and two alternates for every post, as a draft for you to approve."
        busy={agent.busy}
        onSample={trySample}
      />
      <div className={styles.grid}>
        <form className={`tb-clip ${styles.panel}`} onSubmit={submit} noValidate>
          <p className={styles.step}>1 · Add the calendar</p>
          <FileDrop
            extensions={UPLOADS.extensions}
            multiple
            title={calendar ? calendar.name : "Choose the calendar (.csv)"}
            hintId={id("calendar-hint")}
            hint="Columns: date, platform, topic. Optional: post_type, notes. Up to 40 posts for Instagram, LinkedIn or X. A .zip with the calendar and brand rules works too. Read once and thrown away, never stored."
            onFiles={addFiles}
          />
          <p>
            <a href={`${SAMPLE}/content_calendar.csv`} download>
              Download the sample calendar
            </a>{" "}
            to see the format.
          </p>

          <p className={styles.step}>2 · The brand rules, and who signs off</p>
          <div className="field-wrap">
            <label className="field-label" htmlFor={id("rules")}>
              Brand rules (optional)
            </label>
            <textarea
              id={id("rules")}
              className="field"
              rows={6}
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              maxLength={MAX_RULES}
              aria-describedby={id("rules-hint")}
              placeholder={"Tone: Warm, a bit witty\nBanned words: cheap, hipster\nRequired hashtags: #YourBrand\nEmoji: yes"}
            />
            <span id={id("rules-hint")} className="field-hint">
              One rule per line: Tone, Banned words, Required hashtags, Emoji (yes or no).
            </span>
          </div>
          <div className="field-wrap">
            <label className="field-label" htmlFor={id("approver")}>
              Who approves the captions
            </label>
            <input
              id={id("approver")}
              className="field"
              value={approver}
              onChange={(e) => setSettings({ ...settings, approver: e.target.value })}
              maxLength={60}
              autoComplete="name"
            />
          </div>

          <SettingsPanel
            fields={fields.filter((f) => f.key !== "approver")}
            value={settings}
            onChange={setSettings}
            defaults={defaults}
            note="Set the length, hashtags, call to action and language."
          />

          <button
            className={`btn btn-red tb-btn ${styles.go}`}
            type="submit"
            disabled={agent.busy}
            aria-busy={agent.busy}
          >
            {agent.busy ? "Writing the captions…" : "Write the captions"}
          </button>
        </form>

        <DraftPanel
          id={id("out-title")}
          run={agent}
          teamTime={`~${Math.round(teamMinutes / 60)} hours for a month`}
          empty="Your captions appear here, three per post, each with its own Copy button. One that breaks a rule twice is marked REWRITE with the reason."
          working={WORKING}
          csvName="captions.csv"
          source={({ ai }) =>
            `${ai ? "Written by the AI, then checked against the brand rules and the calendar by code." : "Fill-in templates, checked against the brand rules by code."} Caption Batcher`
          }
        />
      </div>
    </>
  );
}
