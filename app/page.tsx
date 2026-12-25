import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Catalogue } from "@/components/home/Catalogue";
import { Claim } from "@/components/home/Claim";
import { Deals } from "@/components/home/Deals";
import { Faq, FAQS } from "@/components/home/Faq";
import { Hero } from "@/components/home/Hero";
import { Matcher } from "@/components/home/Matcher";
import { Pricing } from "@/components/home/Pricing";
import { ProofBar } from "@/components/home/ProofBar";
import { claudeEnabled } from "@/lib/claude-match";
import { AGENTS, NICHES, PACKS } from "@/lib/agents";
import { isLiveAgent } from "@/lib/live-agents/registry";
import { SITE_URL } from "@/lib/site";

export default function Home() {
  // Plain, serialisable copies for the client islands.
  const agents = AGENTS.map((a) => ({ ...a, live: isLiveAgent(a.id) }));
  const niches = NICHES.map((n) => ({ ...n }));
  const names = Object.fromEntries(AGENTS.map((a) => [a.id, a.name]));
  const hours = Object.fromEntries(AGENTS.map((a) => [a.id, a.hrs]));
  const packs = PACKS.map((p) => ({
    niche: p.niche.id,
    name: p.name,
    business: p.niche.name,
    short: p.niche.short,
    agents: p.agents.map(({ id, name, job, proof, hrs }) => ({ id, name, job, proof, hrs, live: isLiveAgent(id) })),
  }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", name: "Proofwork", url: SITE_URL },
      {
        "@type": "FAQPage",
        mainEntity: FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <div className="page">
      <Header />
      <main id="main">
        <Hero agentCount={AGENTS.length} />
        <Matcher agents={agents} niches={niches} ai={claudeEnabled()} />
        {/* The picked bar sticks to the bottom of the screen through these four sections. */}
        <div>
          <Deals packs={packs} />
          <Catalogue agents={agents} niches={niches} />
          <Pricing />
          <Faq />
          <ProofBar hours={hours} />
        </div>
        <Claim agentNames={names} />
      </main>
      <Footer />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
