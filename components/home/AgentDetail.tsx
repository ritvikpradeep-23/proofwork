import Link from "next/link";
import { AddToProofButton } from "@/components/agent/AddToProofButton";
import { Coin } from "@/components/ui/Coin";
import { inr, initials } from "@/lib/format";
import { PRICE_SINGLE } from "@/lib/pricing";
import styles from "./AgentDetail.module.css";

export type CatalogueAgent = {
  id: string;
  niche: string;
  name: string;
  job: string;
  in: string;
  out: string;
  proof: string;
  hrs: number;
};

/** Detail card body: used by the sticky panel (desktop) and the bottom sheet (mobile). */
export function AgentDetail({
  agent,
  nicheName,
  gc,
  titleId,
}: {
  agent: CatalogueAgent;
  nicheName: string;
  gc: string;
  titleId: string;
}) {
  return (
    <div className={styles.detail}>
      <div className={styles.top}>
        <Coin gc={gc} size={76}>
          {initials(agent.name)}
        </Coin>
        <div>
          <p className={`mono ${styles.niche}`}>{nicheName}</p>
          <h3 id={titleId} className={`serif ${styles.name}`}>
            {agent.name}
          </h3>
        </div>
      </div>
      <p className={styles.job}>{agent.job}</p>
      <dl className={styles.facts}>
        <div>
          <dt>Works with</dt>
          <dd>{agent.in}</dd>
        </div>
        <div>
          <dt>Delivers</dt>
          <dd>{agent.out}</dd>
        </div>
        <div className={styles.proof}>
          <dt className="mono">Prove it on</dt>
          <dd>{agent.proof}</dd>
        </div>
        <div className={styles.line}>
          <dt>Time back (estimate)</dt>
          <dd>~{agent.hrs} h / week</dd>
        </div>
        <div className={styles.line} style={{ border: 0, paddingTop: 0 }}>
          <dt>Price</dt>
          <dd>{inr(PRICE_SINGLE)} / month</dd>
        </div>
      </dl>
      <AddToProofButton id={agent.id} name={agent.name} size="md" />
      <Link href={`/agents/${agent.id}`} className={`go ${styles.more}`}>
        Full details <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
