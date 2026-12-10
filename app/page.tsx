import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Bench } from "@/components/home/Bench";
import { Catalogue } from "@/components/home/Catalogue";
import { Claim } from "@/components/home/Claim";
import { Faq } from "@/components/home/Faq";
import { Hero } from "@/components/home/Hero";
import { Matcher } from "@/components/home/Matcher";
import { claudeEnabled } from "@/lib/claude-match";
import { HowItWorks } from "@/components/home/HowItWorks";
import { Pricing } from "@/components/home/Pricing";
import { ProofBar } from "@/components/home/ProofBar";
import { ProofRace } from "@/components/home/ProofRace";
import { AGENTS, BENCH, NICHES } from "@/lib/agents";
import { NICHE_COLOURS } from "@/lib/niche-colours";
import { SITE_URL } from "@/lib/site";
import { FAQS } from "@/components/home/Faq";

export default function Home() {
  // Plain, serialisable copies for the client islands.
  const agents = AGENTS.map((a) => ({ ...a }));
  const niches = NICHES.map((n) => ({ ...n }));
  const names = Object.fromEntries(AGENTS.map((a) => [a.id, a.name]));
  const hours = Object.fromEntries(AGENTS.map((a) => [a.id, a.hrs]));

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", name: "Proofwork", url: SITE_URL },
      {
        "@type": "FAQPage",
        mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };

  return (
    <div className="page">
      <div className="sky" aria-hidden="true" />
      <Header />
      <main id="main">
        <Hero agentCount={AGENTS.length} nicheCount={NICHES.length} />
        <Bench agents={BENCH} niches={NICHES} total={AGENTS.length} />
        <ProofRace />
        <Matcher agents={agents} niches={niches} ai={claudeEnabled()} />
        <div>
          <Catalogue agents={agents} niches={niches} colours={NICHE_COLOURS} />
          <HowItWorks />
          <Pricing />
          <Faq />
          <ProofBar hours={hours} />
        </div>
        <Claim agentNames={names} />
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </div>
  );
}
