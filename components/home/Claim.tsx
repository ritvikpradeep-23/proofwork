import { LeadForm } from "./LeadForm";
import styles from "./Claim.module.css";

export function Claim({ agentNames }: { agentNames: Record<string, string> }) {
  return (
    <section id="claim" className="wrap" aria-labelledby="claim-title">
      <div className={`on-dark ${styles.box}`}>
        <p className={`tb-mk ${styles.badge}`}>First 10 teams free!</p>
        <h2 id="claim-title" className={`tb-x ${styles.title}`}>
          Send one job.
          <br />
          <span className={styles.red}>Get the proof.</span>
        </h2>
        <p className={styles.lead}>We reply within two working days.</p>
        <LeadForm agentNames={agentNames} />
      </div>
    </section>
  );
}
