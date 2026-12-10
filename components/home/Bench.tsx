import { Button2 } from "@/components/ui/Button";
import { Coin } from "@/components/ui/Coin";
import { initials } from "@/lib/format";
import { nicheColour } from "@/lib/niche-colours";
import type { Agent, Niche } from "@/lib/agents";
import { BenchCard } from "./BenchCard";
import styles from "./Bench.module.css";

export function Bench({ agents, niches, total }: { agents: readonly Agent[]; niches: readonly Niche[]; total: number }) {
  const short = new Map(niches.map((n) => [n.id, n.short]));
  return (
    <section id="bench" className={`wrap ${styles.section}`} aria-labelledby="bench-title">
      <div className={styles.head}>
        <div>
          <p className="eyebrow">The bench</p>
          <h2 id="bench-title" className="serif h-section" style={{ marginTop: 10 }}>
            Ready to start <em>this week.</em>
          </h2>
        </div>
        <div className={styles.headLinks}>
          <Button2 href="#match">Help me choose</Button2>
          <Button2 href="#agents">All {total} agents →</Button2>
        </div>
      </div>
      <div className={styles.rail}>
        <ul className={styles.grid}>
          {agents.map((a) => (
            <li key={a.id} className={styles.item}>
              <BenchCard id={a.id} className={`lift glass ${styles.card}`}>
                <Coin gc={nicheColour(a.niche)} size={104}>
                  {initials(a.name)}
                </Coin>
                <span className={styles.name}>{a.name}</span>
                <span className={`mono ${styles.niche}`}>{short.get(a.niche)}</span>
                <span className={styles.job}>{a.job}</span>
                <span className="go">
                  ~{a.hrs} h back / week <span aria-hidden="true">→</span>
                </span>
              </BenchCard>
            </li>
          ))}
        </ul>
        <div className={styles.line} aria-hidden="true" />
      </div>
    </section>
  );
}
