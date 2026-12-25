import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToProofButton } from "@/components/agent/AddToProofButton";
import { ProofListLink } from "@/components/agent/ProofListLink";
import { ApprovalChaserTool } from "@/components/agent/live/ApprovalChaserTool";
import { BriefBuilderTool } from "@/components/agent/live/BriefBuilderTool";
import { CaptionBatcherTool } from "@/components/agent/live/CaptionBatcherTool";
import { MeetingRecapperTool } from "@/components/agent/live/MeetingRecapperTool";
import { ReportRunnerTool } from "@/components/agent/live/ReportRunnerTool";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { AGENTS, agentsInNiche, getAgent, getNiche, PACKS } from "@/lib/agents";
import { inr } from "@/lib/format";
import { isLiveAgent, LIVE_AGENTS } from "@/lib/live-agents/registry";
import { PRICE_SINGLE, PRICE_TEAM, TEAM_SIZE } from "@/lib/pricing";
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

const ROTS = ["-1.2deg", "0.8deg", "-0.5deg", "1.4deg"];

export default async function AgentPage({ params }: Params) {
  const { id } = await params;
  const agent = getAgent(id);
  if (!agent) notFound();
  const niche = getNiche(agent.niche);
  const others = agentsInNiche(agent.niche).filter((a) => a.id !== agent.id);
  const pack = PACKS.find((p) => p.niche.id === niche.id)!;
  const live = isLiveAgent(agent.id) ? LIVE_AGENTS[agent.id] : null;

  return (
    <div className="page">
      <Header />
      <main id="main" className="wrap">
        <nav aria-label="Breadcrumb" className={styles.crumbs}>
          <ol>
            <li>
              <Link href="/#wanted">All agents</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href={`/?niche=${niche.id}#wanted`}>{niche.short}</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{agent.name}</li>
          </ol>
        </nav>

        <article className={styles.hero}>
          <div className={styles.copy}>
            <p className={`tb-mk ${styles.wanted}`}>Wanted by {niche.short}!</p>
            {live && (
              <p>
                <a href="#try" className={`stamp ${styles.liveStamp}`}>
                  Live: try it free below
                </a>
              </p>
            )}
            <h1 className={`tb-x ${styles.title}`}>{agent.name}</h1>
            <p className={styles.lead}>{agent.job}</p>
            <p className={styles.niche}>For {niche.name.toLowerCase()}</p>
          </div>

          <div className={styles.cardCol}>
            <div className={`tb-dots ${styles.backdrop}`} aria-hidden="true" />
            <div className={`tb-clip ${styles.card}`} style={{ "--rot": "-1.5deg" } as React.CSSProperties}>
              <span className="tape" aria-hidden="true" />
              <h2 className={`tb-x ${styles.cardTitle}`}>The job sheet</h2>
              <dl className={styles.facts}>
                <div>
                  <dt>Works with</dt>
                  <dd>{agent.in}</dd>
                </div>
                <div>
                  <dt>Delivers</dt>
                  <dd>{agent.out}</dd>
                </div>
                <div>
                  <dt>Prove it on</dt>
                  <dd>
                    <mark>{agent.proof}</mark>
                  </dd>
                </div>
                <div>
                  <dt>Time back (estimate)</dt>
                  <dd>~{agent.hrs}h a week</dd>
                </div>
                <div>
                  <dt>Human check</dt>
                  <dd>Every action waits for your approval</dd>
                </div>
                <div>
                  <dt>Price</dt>
                  <dd>{inr(PRICE_SINGLE)} a month, after the proof</dd>
                </div>
              </dl>
              <div className={styles.actions}>
                <AddToProofButton id={agent.id} name={agent.name} size="lg" />
                <Link href="/#claim" className="btn btn-red tb-btn">
                  Get a free proof
                </Link>
              </div>
              <ProofListLink />
              <p className={styles.note}>
                Hours back is a planning estimate. Your proof measures the real number on your own work.
              </p>
            </div>
          </div>
        </article>

        {live && (
          <section id="try" className={styles.try} aria-labelledby="try-title">
            <div className="sec-head">
              <h2 id="try-title" className={`tb-x ${styles.moreTitle}`}>
                Try it now
              </h2>
            </div>
            {agent.id === "brief-builder" ? (
              <>
                <p className={styles.tryLead}>
                  Paste a kickoff call transcript or notes, or use one of our made-up calls. You get a one-page brief in
                  your template, with the quote behind every line, for a person to check and approve. Nothing is sent to
                  your client and your notes aren&apos;t stored.
                </p>
                <BriefBuilderTool
                  teamMinutes={live.meta.teamTimeMinutes}
                  fields={live.settings?.fields ?? []}
                  defaults={live.settings?.defaults ?? {}}
                />
              </>
            ) : agent.id === "approval-chaser" ? (
              <>
                <p className={styles.tryLead}>
                  Run it on your approvals tracker, or on our made-up sample agency. You get today&apos;s decisions
                  (nudge, wait or escalate) and draft nudges, following your own rules, for a person to check and
                  approve. Nothing is sent anywhere and your files aren&apos;t stored.
                </p>
                <ApprovalChaserTool
                  teamMinutes={live.meta.teamTimeMinutes}
                  fields={live.settings?.fields ?? []}
                  defaults={live.settings?.defaults ?? {}}
                />
              </>
            ) : agent.id === "meeting-recapper" ? (
              <>
                <p className={styles.tryLead}>
                  Paste the notes from a client call, or use one of our made-up calls. You get a recap email and a to-do
                  list, with the words behind every line, for a person to check and approve. Nothing is sent to your
                  client and your notes aren&apos;t stored.
                </p>
                <MeetingRecapperTool
                  teamMinutes={live.meta.teamTimeMinutes}
                  fields={live.settings?.fields ?? []}
                  defaults={live.settings?.defaults ?? {}}
                />
              </>
            ) : agent.id === "caption-batcher" ? (
              <>
                <p className={styles.tryLead}>
                  Run it on your content calendar, or on our made-up coffee brand. You get a caption and two alternates
                  for every post, inside your brand rules, for a person to check and approve. Nothing is posted and your
                  files aren&apos;t stored.
                </p>
                <CaptionBatcherTool
                  teamMinutes={live.meta.teamTimeMinutes}
                  fields={live.settings?.fields ?? []}
                  defaults={live.settings?.defaults ?? {}}
                />
              </>
            ) : (
              <>
                <p className={styles.tryLead}>
                  Run it on this week&apos;s exports, or on our made-up sample data. You get the same draft a client
                  would, for a person to check and approve. Nothing is sent anywhere and your files aren&apos;t stored.
                </p>
                <ReportRunnerTool teamMinutes={live.meta.teamTimeMinutes} />
              </>
            )}
          </section>
        )}

        <section className={styles.more} aria-labelledby="more-title">
          <div className="sec-head">
            <h2 id="more-title" className={`tb-x ${styles.moreTitle}`}>
              More for {niche.short}
            </h2>
            <Link href={`/?niche=${niche.id}#wanted`} className="btn btn-line btn-sm tb-btn">
              See them in Help wanted
            </Link>
          </div>
          <ul className={styles.grid}>
            {others.map((o, i) => (
              <li
                key={o.id}
                className={`tb-clip ${styles.other}`}
                style={{ "--rot": ROTS[i % ROTS.length], "--tape": `${i % 2 ? 4 : -3}deg` } as React.CSSProperties}
              >
                <span className="tape" aria-hidden="true" />
                <h3 className={`tb-x ${styles.otherName}`}>
                  <Link href={`/agents/${o.id}`} className={styles.otherLink}>
                    {o.name}
                  </Link>
                </h3>
                <p className={styles.otherJob}>{o.job}</p>
                <p className={styles.otherHrs}>~{o.hrs}h a week back</p>
              </li>
            ))}
          </ul>
          <div className={styles.deal}>
            <p>
              <b>
                The {pack.name}: all five for {inr(PRICE_TEAM)} a month.
              </b>{" "}
              That&apos;s {inr(TEAM_SIZE * PRICE_SINGLE - PRICE_TEAM)} a month less than one by one.
            </p>
            <Link href={`/?niche=${niche.id}#deals`} className="btn tb-btn">
              See the package
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
