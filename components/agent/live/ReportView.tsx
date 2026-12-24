"use client";

import { useState } from "react";
import styles from "./ReportRunnerTool.module.css";

/** Table names for screen readers, from each table's first column heading. */
const TABLE_LABEL: Record<string, string> = {
  Metric: "Metrics",
  Item: "Pending approvals",
  Platform: "Campaigns",
};

/** A cell that is a number, an amount, a change or a blank marker. */
const NUMERIC = /^(?:[₹$]?\s?[-+−]?[\d.,]+\s?(?:%|x|pp)?|-|n\/a|—)$/i;

/** One draft nudge: who it's for, the text, and its own Copy button (each goes to a different client). */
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
      <button type="button" className="btn btn-line btn-sm tb-btn" onClick={copy} aria-label={`Copy nudge: ${label}`}>
        {copied ? "Copied" : "Copy nudge"}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? "Nudge copied" : ""}
      </span>
    </figure>
  );
}

/**
 * Renders a live agent's plain-text draft as React. No raw HTML.
 * The format: a "SUMMARY - " or "CREATIVE BRIEF - " title, numbered lines, | tables |, "- " lists,
 * "Heading:" and ALL-CAPS section lines, "label:" followed by "> nudge text" (with an optional
 * "Subject:" line between), [MISSING] and CONFLICT flags, and a closing "Status:" line.
 */
export function ReportView({ text, headingRef }: { text: string; headingRef: React.Ref<HTMLHeadingElement> }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split("\n");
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
      blocks.push(<NudgeCard key={i} label={l.slice(0, -1)} text={next.slice(2)} />);
      i++;
    } else if (l.endsWith(":") && next.startsWith("Subject: ") && (lines[i + 2] ?? "").startsWith("> ")) {
      blocks.push(<NudgeCard key={i} label={l.slice(0, -1)} subject={next.slice(9)} text={lines[i + 2]!.slice(2)} />);
      i += 2;
    } else if (l.startsWith("SUMMARY - ") || l.startsWith("CREATIVE BRIEF - ")) {
      blocks.push(
        <h3 key={i} ref={headingRef} tabIndex={-1} className={`tb-x ${styles.reportTitle}`}>
          {l.replace(/^SUMMARY - /, "").replace(/^CREATIVE BRIEF - /, "Creative brief for ")}
        </h3>,
      );
    } else if (/^[A-Z][A-Z ]{3,}( \(.+\))?$/.test(l)) {
      blocks.push(
        <h4 key={i} className={styles.sectionHead}>
          {l.charAt(0) + l.slice(1).toLowerCase()}
        </h4>,
      );
    } else if (/\[MISSING|^[A-Za-z ()&']+: CONFLICT - /.test(l)) {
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
