"use client";

import { useState } from "react";
import styles from "./ReportRunnerTool.module.css";

/** Table names for screen readers, from each table's first column heading. */
const TABLE_LABEL: Record<string, string> = {
  Metric: "Metrics",
  Item: "Pending approvals",
  Platform: "Campaigns",
};

/** How each agent's first line reads as a heading. */
const TITLES: [string, string][] = [
  ["SUMMARY - ", ""],
  ["CREATIVE BRIEF - ", "Creative brief for "],
  ["MEETING RECAP - ", "Recap of the call on "],
  ["CAPTION SHEET - ", "Captions for "],
];

/** A cell that is a number, an amount, a change or a blank marker. */
const NUMERIC = /^(?:[₹$]?\s?[-+−]?[\d.,]+\s?(?:%|x|pp)?|-|n\/a|—)$/i;

/** One draft to send or post: who it's for, the text, and its own Copy button. */
function NudgeCard({ label, subject, text }: { label: string; subject?: string; text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <figure className={styles.nudge}>
      <figcaption className={styles.nudgeLabel}>{label}</figcaption>
      {subject && <p className={styles.nudgeSubject}>Subject: {subject}</p>}
      <blockquote className={styles.nudgeText}>{text}</blockquote>
      <button type="button" className="btn btn-line btn-sm tb-btn" onClick={copy} aria-label={`Copy: ${label}`}>
        {copied ? "Copied" : "Copy this"}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? "Text copied" : ""}
      </span>
    </figure>
  );
}

/**
 * Renders a live agent's plain-text draft as React. No raw HTML.
 * The format: an optional "Running without AI:" banner, a title (see TITLES), numbered lines, | tables |, "- " lists,
 * "Heading:" and ALL-CAPS section lines, "label:" followed by one or more "> text" lines (with an optional
 * "Subject:" line between), [MISSING] and CONFLICT flags, and a closing "Status:" line.
 */
export function ReportView({ text, headingRef }: { text: string; headingRef: React.Ref<HTMLHeadingElement> }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split("\n");
  /** The run of "> " lines from `from` on, joined, and the index of its last line. */
  const quoted = (from: number): [string, number] => {
    let to = from;
    while (/^>( |$)/.test(lines[to + 1] ?? "")) to++;
    return [
      lines
        .slice(from, to + 1)
        .map((q) => q.replace(/^> ?/, ""))
        .join("\n"),
      to,
    ];
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    const next = lines[i + 1] ?? "";
    if (l.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.startsWith("|")) {
        if (!/^\|[-| ]+\|$/.test(lines[i]!))
          rows.push(
            lines[i]!.slice(1, -1)
              .split("|")
              .map((c) => c.trim()),
          );
        i++;
      }
      i--;
      const [head = [], ...body] = rows;
      const label = TABLE_LABEL[head[0] ?? ""] ?? "Results";
      // Columns of words (a reason, a client's name) wrap; columns of numbers stay on one line.
      const wraps = head.map((_, j) => {
        const cells = body.map((r) => r[j] ?? "");
        const numeric = cells.filter((c) => NUMERIC.test(c)).length;
        return numeric < cells.length / 2 && Math.max(0, ...cells.map((c) => c.length)) > 20;
      });
      blocks.push(
        // Wide tables scroll sideways; tabIndex lets keyboard users scroll them too.
        <div className={styles.tableWrap} key={i} tabIndex={0} role="region" aria-label={`${label} table`}>
          <table>
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, k) => (
                <tr key={k}>
                  {r.map((c, j) => (
                    <td key={j} className={wraps[j] ? styles.wrapCell : undefined}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^\d+\. /.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i]!)) items.push(lines[i++]!.replace(/^\d+\. /, ""));
      i--;
      blocks.push(
        <ol key={i} className={styles.summary}>
          {items.map((s, k) => (
            <li key={k}>{s}</li>
          ))}
        </ol>,
      );
    } else if (l.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i]!.startsWith("- ")) items.push(lines[i++]!.slice(2));
      i--;
      blocks.push(
        <ul key={i} className={styles.needs}>
          {items.map((s, k) => (
            <li key={k}>{s}</li>
          ))}
        </ul>,
      );
    } else if (l.endsWith(":") && next.startsWith("> ")) {
      const [body, end] = quoted(i + 1);
      blocks.push(<NudgeCard key={i} label={l.slice(0, -1)} text={body} />);
      i = end;
    } else if (l.endsWith(":") && next.startsWith("Subject: ") && (lines[i + 2] ?? "").startsWith("> ")) {
      const [body, end] = quoted(i + 2);
      blocks.push(<NudgeCard key={i} label={l.slice(0, -1)} subject={next.slice(9)} text={body} />);
      i = end;
    } else if (l.startsWith("Running without AI:")) {
      blocks.push(
        <p key={i} className={styles.error} role="note">
          {l}
        </p>,
      );
    } else if (TITLES.some(([t]) => l.startsWith(t))) {
      const [prefix, heading] = TITLES.find(([t]) => l.startsWith(t))!;
      blocks.push(
        <h3 key={i} ref={headingRef} tabIndex={-1} className={`tb-x ${styles.reportTitle}`}>
          {heading + l.slice(prefix.length)}
        </h3>,
      );
    } else if (/^[A-Z][A-Z ]{3,}( \(.+\))?$/.test(l)) {
      blocks.push(
        <h4 key={i} className={styles.sectionHead}>
          {l.charAt(0) + l.slice(1).toLowerCase()}
        </h4>,
      );
    } else if (/\[MISSING|\[REWRITE|^[A-Za-z ()&']+: CONFLICT - /.test(l)) {
      blocks.push(
        <p key={i} className={styles.flag}>
          {l}
        </p>,
      );
    } else if (l.startsWith("Needs a human:") || (l.endsWith(":") && l.length < 60)) {
      blocks.push(
        <p key={i} className={styles.needsHead}>
          {l}
        </p>,
      );
    } else if (l.startsWith("Status:")) {
      blocks.push(
        <p key={i} className={styles.status}>
          {l}
        </p>,
      );
    } else if (l.trim()) blocks.push(<p key={i}>{l}</p>);
  }
  return <div className={styles.report}>{blocks}</div>;
}
