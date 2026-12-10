import { LeadForm } from "./LeadForm";
import styles from "./Claim.module.css";

export function Claim({ agentNames }: { agentNames: Record<string, string> }) {
  return (
    <section id="claim" className={`wrap ${styles.section}`} aria-labelledby="claim-title">
      <div className={`glass gloss ${styles.box}`}>
        <div>
          <p className="eyebrow">Start here</p>
          <h2 id="claim-title" className="serif h-claim" style={{ marginTop: 12 }}>
            Send one job. <em>Get the proof back.</em>
          </h2>
          <p className="lead" style={{ marginTop: 16 }}>
            Free for the first ten teams. We reply within two working days.
          </p>
        </div>
        <LeadForm agentNames={agentNames} />
      </div>
    </section>
  );
}
