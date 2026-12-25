import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms (draft)",
  description: "Draft terms of use for the Proofwork website.",
  alternates: { canonical: "/terms" },
  robots: { index: false, follow: true },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms">
      <p>Last updated: [DATE]. These terms cover use of this website. Paid plans will have their own agreement.</p>
      <h2>Who you&apos;re dealing with</h2>
      <p>
        [COMPANY LEGAL NAME], [REGISTERED ADDRESS], GSTIN [GSTIN]. Contact: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <h2>Proofs</h2>
      <p>
        A proof is free and creates no obligation. We rerun a job you choose and report the time and output. Numbers on
        this website are examples, not promises; a proof measures your own.
      </p>
      <h2>Prices</h2>
      <p>
        Prices shown are proposed launch prices in Indian rupees, before GST, and may change before you sign up. The price
        in your order or agreement is the one that applies.
      </p>
      <h2>Your content</h2>
      <p>
        You keep all rights in the files and data you send us. You give us permission to use them only to run your proof
        and the agents you subscribe to. [CONFIRM CONFIDENTIALITY / NDA TERMS]
      </p>
      <h2>Agents and approvals</h2>
      <p>
        Agents draft work for a person to approve. You are responsible for reviewing anything before you approve it.
        [LIMITATION OF LIABILITY CLAUSE]
      </p>
      <h2>Governing law</h2>
      <p>[GOVERNING LAW AND JURISDICTION, e.g. courts at [CITY], India]</p>
    </LegalPage>
  );
}
