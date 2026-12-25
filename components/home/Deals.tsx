"use client";

import Link from "next/link";
import { useRef } from "react";
import { Chip } from "@/components/ui/Chip";
import { Money } from "@/components/ui/Money";
import { goToClaim } from "@/lib/go-to-claim";
import { useNicheQuery, writeNiche } from "@/lib/niche-query";
import { PRICE_SINGLE, PRICE_TEAM, pricePerHourBack, TEAM_SIZE, yearlyPerMonth } from "@/lib/pricing";
import { proofActions, useProofStore } from "@/lib/proof-store";
import styles from "./Deals.module.css";

type PackAgent = { id: string; name: string; job: string; proof: string; hrs: number; live: boolean };
export type Pack = { niche: string; name: string; business: string; short: string; agents: PackAgent[] };

const ROTS = ["-0.8deg", "0.6deg", "-0.4deg", "0.9deg"];
const ONE_BY_ONE = TEAM_SIZE * PRICE_SINGLE;
const SAVING = ONE_BY_ONE - PRICE_TEAM;

const hoursBack = (p: Pack) => p.agents.reduce((t, a) => t + a.hrs, 0);
const liveCount = (p: Pack) => p.agents.filter((a) => a.live).length;

/** "Package deals": pick a type of business, see its five agents, what they cost and what they give back. */
export function Deals({ packs }: { packs: Pack[] }) {
  const { niche } = useNicheQuery(packs.map((p) => ({ id: p.niche })));
  const titleRef = useRef<HTMLHeadingElement>(null);
  const pack = packs.find((p) => p.niche === niche);

  function open(id: string) {
    writeNiche(id);
    // The card that was pressed is gone, so move to the pack it opened.
    requestAnimationFrame(() => titleRef.current?.focus());
  }

  return (
    <section id="deals" className={`wrap ${styles.section}`} aria-labelledby="deals-title">
      <div className="sec-head">
        <h2 id="deals-title" className="tb-x h-sec">
          Package deals
        </h2>
        <p className={styles.intro}>
          Five agents picked for your kind of business. One price, <Money inrValue={SAVING} /> a month less than hiring
          them one by one.
        </p>
      </div>

      <p className={`label ${styles.ask}`} id="deals-ask">
        What kind of business do you run?
      </p>
      <div className={styles.chips} role="group" aria-labelledby="deals-ask">
        <Chip className="tb-btn" pressed={!pack} onClick={() => writeNiche("all")}>
          Show me all
        </Chip>
        {packs.map((p) => (
          <Chip key={p.niche} className="tb-btn" pressed={p.niche === niche} onClick={() => writeNiche(p.niche)}>
            <span className={styles.long}>{p.business}</span>
            <span className={styles.short}>{p.short}</span>
          </Chip>
        ))}
      </div>
      <p className="sr-only" role="status">
        {pack ? `Showing the ${pack.name}` : `Showing all ${packs.length} packs`}
      </p>

      {pack ? (
        <PackDetail pack={pack} titleRef={titleRef} />
      ) : (
        <ul className={styles.grid}>
          {packs.map((p, i) => (
            <li
              key={p.niche}
              className={`tb-clip ${styles.card}`}
              style={{ "--rot": ROTS[i % ROTS.length] } as React.CSSProperties}
            >
              <p className="kicker">{p.business}</p>
              <h3 className={`tb-x ${styles.cardName}`}>{p.name}</h3>
              <p className={styles.cardList}>{p.agents.map((a) => a.name).join(" · ")}</p>
              <p className={styles.cardFacts}>
                ~{hoursBack(p)}h a week back
                {liveCount(p) > 0 && <span className={styles.cardLive}>{liveCount(p)} live now</span>}
              </p>
              <div className={styles.cardFoot}>
                <p className={styles.cardPrice}>
                  <b className="tb-x">
                    <Money inrValue={PRICE_TEAM} />
                  </b>{" "}
                  a month
                </p>
                <button type="button" className="btn btn-sm tb-btn" onClick={() => open(p.niche)}>
                  See the deal<span className="sr-only">: {p.name}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PackDetail({ pack, titleRef }: { pack: Pack; titleRef: React.RefObject<HTMLHeadingElement | null> }) {
  const picked = useProofStore((s) => s.picked);
  const job = useProofStore((s) => s.job);
  const hours = hoursBack(pack);
  const live = liveCount(pack);
  const all = pack.agents.every((a) => picked.includes(a.id));

  function claim() {
    proofActions.addPicks(pack.agents.map((a) => a.id));
    // Something to start from; anything the visitor already typed stays.
    if (!job.trim()) proofActions.setJob((pack.agents.find((a) => a.live) ?? pack.agents[0]!).proof);
    goToClaim();
  }

  return (
    <div className={styles.detail}>
      <div className={styles.team}>
        <p className="kicker">For {pack.business}</p>
        <h3 ref={titleRef} tabIndex={-1} className={`tb-x ${styles.packName}`}>
          The {pack.name}
        </h3>
        <ol className={styles.agents}>
          {pack.agents.map((a) => (
            <li key={a.id}>
              <div>
                <h4 className={styles.agentName}>
                  <Link href={`/agents/${a.id}`} prefetch={false}>
                    {a.name}
                  </Link>
                </h4>
                <p className={styles.agentJob}>{a.job}</p>
                {a.live ? (
                  <Link href={`/agents/${a.id}#try`} prefetch={false} className={styles.live}>
                    Live: try it now<span className="sr-only">: {a.name}</span>
                  </Link>
                ) : (
                  <p className={styles.soon}>Coming soon</p>
                )}
              </div>
              <p className={styles.agentHrs}>~{a.hrs}h a week</p>
            </li>
          ))}
        </ol>
      </div>

      <div className={`tb-clip on-dark ${styles.offer}`} style={{ "--rot": "0.8deg" } as React.CSSProperties}>
        <p className={styles.was}>
          One by one:{" "}
          <s>
            <Money inrValue={ONE_BY_ONE} />
          </s>
        </p>
        <p className={`tb-x ${styles.price}`}>
          <Money inrValue={PRICE_TEAM} />
        </p>
        <p className={styles.per}>a month for all five, before GST</p>
        <p className={`tb-mk ${styles.save}`}>
          Save{" "}
          <span>
            <Money inrValue={SAVING} />
          </span>{" "}
          every month
        </p>

        <dl className={styles.sums}>
          <div>
            <dt>Hours back (estimate)</dt>
            <dd>~{hours}h a week</dd>
          </div>
          <div>
            <dt>What each hour back costs</dt>
            <dd>
              ~<Money inrValue={pricePerHourBack(PRICE_TEAM, hours)} />
            </dd>
          </div>
          <div>
            <dt>Paid yearly, 2 months free</dt>
            <dd>
              <Money inrValue={yearlyPerMonth(PRICE_TEAM)} /> a month
            </dd>
          </div>
        </dl>

        <button type="button" className={`btn btn-yellow tb-btn ${styles.cta}`} onClick={claim}>
          {all ? "Book my free proof" : "Prove this pack for free"}
        </button>
        <p className={styles.reassure}>No card needed. If it doesn&apos;t win, you walk.</p>
        <ul className={styles.promises}>
          <li>We test it on work you&apos;ve already finished</li>
          <li>You approve everything before it goes out</li>
          <li>Swap agents monthly, cancel any month</li>
        </ul>
        <p className={styles.honest}>
          {live === 0
            ? "These agents are still being built. "
            : `${live} of 5 ${live === 1 ? "is" : "are"} live today. `}
          We&apos;ll tell you which are ready before you pay anything.
        </p>
      </div>
    </div>
  );
}
