import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToProofButton } from "@/components/agent/AddToProofButton";
import { DevInteractive } from "./DevInteractive";
import styles from "./dev.module.css";

export const metadata: Metadata = {
  title: "UI components",
  robots: { index: false, follow: false },
};

/** Component sheet for the Tabloid look. 404 in production builds unless SHOW_DEV_UI=1 was set at build time. */
export default function DevUiPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DEV_UI !== "1") notFound();

  return (
    <main id="main" className={`wrap ${styles.page}`}>
      <h1 className="tb-x h-sec">Components</h1>

      <section className={styles.block} aria-labelledby="dev-type">
        <h2 id="dev-type" className={styles.h2}>
          Type
        </h2>
        <p className="tb-x" style={{ fontSize: 96 }}>
          Help <span style={{ color: "var(--red)" }}>wanted</span>
        </p>
        <p className="tb-mk" style={{ fontSize: 28, color: "var(--red)" }}>
          Exclusive!
        </p>
        <p style={{ fontSize: 21, fontWeight: 500, maxWidth: 560 }}>
          Lead text in Archivo at normal width. <mark>If it doesn&apos;t win, you walk.</mark>
        </p>
        <p className="kicker">Wanted by CA firms</p>
        <p className="label">Label · uppercase 800</p>
        <p className="small muted">Small grey note text.</p>
      </section>

      <section className={styles.block} aria-labelledby="dev-buttons">
        <h2 id="dev-buttons" className={styles.h2}>
          Buttons
        </h2>
        <div className={styles.row}>
          <button type="button" className="btn tb-btn">
            Get my free proof
          </button>
          <button type="button" className="btn btn-line tb-btn">
            See all 60 agents
          </button>
          <button type="button" className="btn btn-red tb-btn">
            Book my proof
          </button>
          <button type="button" className="btn btn-yellow tb-btn">
            Turn over
          </button>
          <button type="button" className="btn btn-sm tb-btn">
            Small
          </button>
          <button type="button" className="btn" disabled>
            Sending…
          </button>
          <AddToProofButton id="report-runner" name="Report Runner" />
        </div>
        <div className={`on-dark ${styles.dark}`}>
          <button type="button" className="btn btn-sm btn-ghost-light">
            Clear
          </button>
          <button type="button" className="btn btn-sm btn-yellow tb-btn">
            Prove them!
          </button>
        </div>
      </section>

      <section className={styles.block} aria-labelledby="dev-inputs">
        <h2 id="dev-inputs" className={styles.h2}>
          Chips and fields
        </h2>
        <DevInteractive />
      </section>

      <section className={styles.block} aria-labelledby="dev-clips">
        <h2 id="dev-clips" className={styles.h2}>
          Clippings, tape, stamp, dots
        </h2>
        <div className={styles.row} style={{ alignItems: "stretch" }}>
          <div className={`tb-clip ${styles.clip}`} style={{ "--rot": "-1.2deg" } as React.CSSProperties}>
            <span className="tape" aria-hidden="true" />
            <p className="kicker">Wanted by Agencies</p>
            <p className="tb-x" style={{ fontSize: 38 }}>
              Report Runner
            </p>
            <span className={`stamp ${styles.stamp}`}>Hired!</span>
          </div>
          <div className={`tb-dots ${styles.clip}`} style={{ background: "var(--yellow)" }}>
            <p className="label">Dot screen on yellow</p>
          </div>
          <div className={`tb-dots ${styles.clip}`} style={{ border: "3px solid var(--ink)" }}>
            <p className="tb-x" style={{ fontSize: 30 }}>
              Agency pack
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
