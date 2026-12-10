import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToProofButton } from "@/components/agent/AddToProofButton";
import { ProofListLink } from "@/components/agent/ProofListLink";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Button2 } from "@/components/ui/Button";
import { Coin } from "@/components/ui/Coin";
import { AGENTS, agentsInNiche, getAgent, getNiche } from "@/lib/agents";
import { inr, initials } from "@/lib/format";
import { nicheColour } from "@/lib/niche-colours";
import { PRICE_SINGLE } from "@/lib/pricing";
import styles from "./agent.module.css";

type Params = { params: Promise<{ id: string }> };

// Only the 60 agents in data/agents.json exist; any other id is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return AGENTS.map((a) => ({ id: a.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const agent = getAgent(id);
  if (!agent) return {};
  const niche = getNiche(agent.niche);
  const title = `${agent.name}: AI agent for ${niche.short}`;
  const description = `${agent.job} Prove it on ${agent.proof.charAt(0).toLowerCase()}${agent.proof.slice(1)} before you pay. ${inr(PRICE_SINGLE)}/month after the proof.`;
  return {
    title,
    description,
    alternates: { canonical: `/agents/${agent.id}` },
    openGraph: { title: `${title} · Proofwork`, description, url: `/agents/${agent.id}`, type: "website" },
    twitter: { card: "summary_large_image", title: `${title} · Proofwork`, description },
  };
}

export default async function AgentPage({ params }: Params) {
  const { id } = await params;
  const agent = getAgent(id);
  if (!agent) notFound();
  const niche = getNiche(agent.niche);
  const gc = nicheColour(agent.niche);
  const others = agentsInNiche(agent.niche).filter((a) => a.id !== agent.id);

  return (
    <div className="page">
      <div className="sky" aria-hidden="true" />
      <Header />
      <main id="main" className="wrap">
        <nav aria-label="Breadcrumb" className={styles.crumbs}>
          <ol>
            <li>
              <Link href="/#agents">All agents</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href={`/?niche=${niche.id}#agents`}>{niche.short}</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{agent.name}</li>
          </ol>
        </nav>

        <article className={styles.hero}>
          <div className={`theme-dark ${styles.coinStage}`}>
            <div className={styles.coinGlow} aria-hidden="true" style={{ background: `radial-gradient(closest-side, ${gc}33, transparent)` }} />
            <Coin gc={gc} size={220}>
              {initials(agent.name)}
            </Coin>
          </div>

          <div className={styles.copy}>
            <p className="eyebrow">{niche.name}</p>
            <h1 className={`serif ${styles.title}`}>{agent.name}</h1>
            <p className="lead">{agent.job}</p>

            <div className="halo">
              <div className={`glass gloss ${styles.card}`}>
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
                  <div className={styles.row}>
                    <dt>Time back (estimate)</dt>
                    <dd>~{agent.hrs} h / week</dd>
                  </div>
                  <div className={styles.row}>
                    <dt>Human check</dt>
                    <dd>Every action waits for your approval</dd>
                  </div>
                  <div className={styles.row}>
                    <dt>Price</dt>
                    <dd>{inr(PRICE_SINGLE)} / month, after the proof</dd>
                  </div>
                </dl>
                <div className={styles.actions}>
                  <AddToProofButton id={agent.id} name={agent.name} size="lg" />
                  <Link href="/#claim" className="btn">
                    Book a free proof
                  </Link>
                </div>
                <ProofListLink />
                <p className={`sm ${styles.note}`}>
                  Hours back is a planning estimate. Your proof measures the real number on your own work.
                </p>
              </div>
            </div>
          </div>
        </article>

        <section className={styles.more} aria-labelledby="more-title">
          <div className={styles.moreHead}>
            <h2 id="more-title" className="serif h-section">
              More for <em>{niche.short}</em>
            </h2>
            <Button2 href={`/?niche=${niche.id}#agents`}>See them in the catalogue →</Button2>
          </div>
          <ul className={styles.grid}>
            {others.map((o) => (
              <li key={o.id}>
                <Link href={`/agents/${o.id}`} className={`glass lift ${styles.other}`}>
                  <Coin gc={gc} size={52} fontSize={22}>
                    {initials(o.name)}
                  </Coin>
                  <span className={styles.otherName}>{o.name}</span>
                  <span className={styles.otherJob}>{o.job}</span>
                  <span className="go">
                    ~{o.hrs} h back / week <span aria-hidden="true">→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
