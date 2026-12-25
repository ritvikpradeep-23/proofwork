"use client";

import { useState } from "react";
import { cx } from "@/components/ui/cx";
import styles from "./ReportRunnerTool.module.css";

/** A box to choose or drop files. A .zip is always accepted: readUploads() opens it in memory. */
export function FileDrop({
  extensions,
  multiple = false,
  title,
  hint,
  hintId,
  onFiles,
}: {
  extensions: string[];
  multiple?: boolean;
  title: string;
  hint?: string;
  hintId: string;
  onFiles: (files: File[]) => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={cx(styles.drop, over && styles.dropOver)}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files.length) onFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <input
        type="file"
        accept={[...extensions, ".zip"].join(",")}
        multiple={multiple}
        className="sr-only"
        aria-describedby={hint ? hintId : undefined}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // so picking the same file again still counts
          if (files.length) onFiles(files);
        }}
      />
      <strong>{title}</strong>
      {hint && <span id={hintId}>{hint}</span>}
    </label>
  );
}
