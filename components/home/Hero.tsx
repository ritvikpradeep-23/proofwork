import type { CSSProperties } from "react";
import { Pill } from "@/components/ui/Pill";
import { Seal } from "@/components/ui/Seal";
import { HeroJobForm } from "./HeroJobForm";
import { SealStage } from "./SealStage";
import styles from "./Hero.module.css";

export function Hero({ agentCount, nicheCount }: { agentCount: number; nicheCount: number }) {
  return (
    <section id="top" className={`wrap ${styles.hero}`} aria-labelledby="hero-title">
      <div className={styles.copy}>
        <p className="eyebrow rise">
          AI agents for Indian teams · {agentCount} jobs · {nicheCount} industries
        </p>
        <h1 id="hero-title" className="serif h-hero rise" style={{ "--d": ".08s" } as CSSProperties}>
          Hire the agent <em>after</em> it proves itself.
        </h1>
        <p className={`lead rise ${styles.lead}`} style={{ "--d": ".16s" } as CSSProperties}>
          Send us one job your team already finished. We rerun it with an agent and hand you both versions, side by side.
          It joins your team only if it wins.
        </p>
        <HeroJobForm />
        <p className="sm rise" style={{ "--d": ".3s" } as CSSProperties}>
          No card. Every action waits for your approval. Cancel any month.
        </p>
      </div>

      <SealStage className={`theme-dark rise ${styles.stage}`}>
        <div className={styles.shadow} aria-hidden="true" />
        <Seal ringId="hero-seal-ring" />
        <Pill className={styles.p1}>38 COD orders confirmed</Pill>
        <Pill className={styles.p2} dot="#A9C1FF">
          Weekly report drafted · <b>awaiting you</b>
        </Pill>
        <Pill className={styles.p3} dot="#F6C98B">
          3 approvals chased
        </Pill>
        <p className={styles.sample}>Sample workspace · example numbers</p>
      </SealStage>
    </section>
  );
}
