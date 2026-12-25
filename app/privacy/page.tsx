import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy (draft)",
  description: "Draft privacy notice for the Proofwork website.",
  alternates: { canonical: "/privacy" },
  robots: { index: false, follow: true },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy">
      <p>Last updated: [DATE]. This notice covers the Proofwork website and the &ldquo;Book a proof&rdquo; form.</p>
      <h2>Who we are</h2>
      <p>Proofwork is run by [COMPANY LEGAL NAME], [REGISTERED ADDRESS]. Contact: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
      <h2>What we collect</h2>
      <ul>
        <li>The work email and job description you type into the form.</li>
        <li>The agents you added to your proof list, if any.</li>
        <li>Your browser&apos;s user-agent string and the time you sent the form.</li>
        <li>A one-way hash of your IP address, kept for a day, to stop the form being spammed.</li>
      </ul>
      <p>
        Your proof list is stored in your own browser (localStorage), not on our servers. We don&apos;t use advertising
        or analytics cookies.
      </p>
      <h2>Why we use it</h2>
      <p>To reply to your request, run the proof you asked for, and follow up about it. Nothing else.</p>
      <h2>Where it is stored</h2>
      <p>
        Form entries are stored in a Postgres database hosted by Neon, and the site is hosted by Vercel. If email
        notifications are on, a copy is sent to the founders through Resend. If you use the agent matcher, what you type
        there is sent to Anthropic&apos;s Claude API to find a matching agent; we don&apos;t store it. If you try Report
        Runner, the files you upload are read on our server and dropped once the report is built; they aren&apos;t
        stored. Only the five summary lines of your report are sent to Anthropic&apos;s Claude API to be reworded. If
        you try Approval Chaser, the tracker, chats or approval log you send are read on our server and dropped once the
        draft is built; they aren&apos;t stored. Two things may go to Anthropic&apos;s Claude API: for a JSON log,
        client replies its rules can&apos;t read, without names or email addresses; for a tracker, the drafted nudges
        (which greet the contact by first name), to be polished. If you try Brief Builder, your call notes are sent to
        Anthropic&apos;s Claude API to be read into a brief, then dropped; we don&apos;t store them. If you try Meeting
        Recapper, your call notes are sent the same way to be read into a recap. If you try Caption Batcher, your
        content calendar and brand rules are sent the same way to have captions written. We don&apos;t store either. The
        agents can be set to use Google&apos;s Gemini API in place of Claude. Each agent&apos;s page says which AI is on;
        if it says Gemini, what is described above goes to Google, which on its free plan may use it to improve its
        products and have people review it. If it says AI is off, nothing goes to an AI company. Settings you change
        under &quot;Your rules&quot; stay in your browser. [CONFIRM REGIONS AND PROCESSORS]
      </p>
      <h2>How long we keep it</h2>
      <p>[DATA RETENTION PERIOD]. Ask us at any time and we&apos;ll delete it.</p>
      <h2>Files you send for a proof</h2>
      <p>[DESCRIBE HOW PROOF FILES ARE HANDLED, WHO CAN SEE THEM, AND WHEN THEY ARE DELETED]</p>
      <h2>Your rights</h2>
      <p>
        You can ask to see, correct or delete what we hold about you by writing to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. [ADD THE RIGHTS AND
        GRIEVANCE OFFICER DETAILS REQUIRED UNDER THE DIGITAL PERSONAL DATA PROTECTION ACT, 2023]
      </p>
    </LegalPage>
  );
}
