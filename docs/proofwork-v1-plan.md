# Proofwork — v1 plan

*AI agents that prove themselves on your own work. "Proofwork" is a working name. Plan dated 10 Dec 2026.*

Live versions: [plan doc](https://claude.ai/artifact/SHJqT84fGX94rTm2FxXzQV) · [website designs](https://claude.ai/artifact/Ad9reBWron18vvKqEEWV7s)

## 1. What we're building

Proofwork sells small AI agents that each do one boring job for a business. Every agent proves itself on the customer's own past work before they pay.

- **Customer:** Indian startups, agencies and service businesses with 5 to 50 people, across 12 niches.
- **What they buy:** one agent per job, flat monthly price per agent with a monthly task cap.
- **How we sell:** a done-for-you demo. We rerun a finished job and show their team's time next to the agent's.
- **Pitch:** "your team gets hours back". Never "replace your staff".
- **Team:** Ritvik (agents and backend) and the skills-hub co-founder.

**Why us, against IndiiAgent, ActionAgents, Sintra and Lindy**

1. **Proof on your own work.** Competitors sell from demos and trials.
2. **Niche agents with tiny jobs.** Easy to test, easy to trust.
3. **Done-for-you setup** in week one, not a self-serve builder.
4. **Private mode (later):** the agent runs on the customer's own machine.

## 2. How an agent is scoped

An agent does one job that (1) fits in one sentence, (2) repeats at least weekly, (3) has a past version to test on, and (4) is safe with a human check. Anything that sends, files or pays is a draft until approved.

Every agent card shows: **Job · Works with · Delivers · Prove it on · Hours back (estimate) · Human check.** Hours-back numbers are planning estimates until a demo measures the real one.

## 3. Agent catalogue: 60 agents across 12 niches

We build and demo 3 agents first. The other 57 are listed as "coming soon" to measure demand.

| Niche | Agent | Job | Prove it on |
| --- | --- | --- | --- |
| Agencies | Report Runner | Builds the weekly client performance report from ad and analytics data. | Last month's report for one client |
| Agencies | Brief Builder | Turns a client kickoff call into a structured creative brief. | A past kickoff call vs. the brief your team wrote |
| Agencies | Caption Batcher | Drafts a month of social captions in the client's brand voice. | Last month's calendar |
| Agencies | Approval Chaser | Tracks pending client approvals and sends polite nudges. | A past project's approval thread |
| Agencies | Competitor Watch | Sends a weekly digest of competitors' new ads, posts and offers. | A competitor audit you already did |
| SaaS | Ticket Tagger | Tags and routes new support tickets and drafts the first reply. | Your last 200 tickets |
| SaaS | Changelog Writer | Turns merged pull requests into customer-friendly release notes. | Your last release notes |
| SaaS | Churn Signal | Flags accounts whose usage is dropping and drafts a check-in. | Last quarter's churned accounts |
| SaaS | Lead Researcher | Enriches new signups with company, role and size, then scores fit. | Your last 100 signups |
| SaaS | Meeting Recapper | Writes the call summary and action items and updates the CRM. | Three recorded sales calls |
| D2C | Review Responder | Replies to marketplace and Google reviews and escalates complaints. | Your last 100 reviews |
| D2C | Listing Writer | Writes product titles, bullets and descriptions from a spec sheet. | 20 listings you already wrote |
| D2C | COD Confirmer | Confirms cash-on-delivery orders on WhatsApp before dispatch to cut RTO. | Last month's COD orders and RTOs |
| D2C | Stock Alert | Sends a daily low-stock list with reorder quantities. | Last quarter's stockouts |
| D2C | Order Status Desk | Answers "where is my order?" with live tracking. | Your last 200 order-status chats |
| CA firms | Invoice Reader | Pulls GSTIN, HSN, tax and totals from invoice PDFs and photos. | Last month's purchase invoices |
| CA firms | GSTR-2B Matcher | Matches the purchase register against GSTR-2B and lists mismatches. | A month you already filed |
| CA firms | Document Chaser | Collects pending client documents with friendly reminders. | Last ITR season's checklist |
| CA firms | Deadline Desk | Keeps each client's GST, TDS and ROC due dates and sends reminders. | Last quarter's due dates |
| CA firms | Statement Sorter | Sorts bank statement lines into ledger heads. | A statement you already reconciled |
| HR | Resume Screener | Scores resumes against a job description, with reasons. | A past role's applicants and your shortlist |
| HR | Interview Scheduler | Finds slots between candidates and the panel and sends invites. | Your last hiring drive |
| HR | JD Writer | Writes the job description and job-board post from manager notes. | Three JDs you already posted |
| HR | Onboarding Buddy | Sends the day-one checklist, collects documents, answers policy FAQs. | Your last new joiner |
| HR | Attendance Summary | Prepares the monthly attendance and leave summary for payroll. | Last month's payroll input |
| Real estate | Lead Qualifier | Replies to portal leads within minutes and asks budget and location. | Last month's portal leads |
| Real estate | Site Visit Booker | Books and confirms site visits and shares the location pin. | Last month's visit log |
| Real estate | Property Copywriter | Writes listing descriptions from specs and photos. | 10 listings you already posted |
| Real estate | Milestone Reminder | Sends construction-milestone payment reminders to buyers. | Last quarter's demand letters |
| Real estate | Cold Lead Nurturer | Re-engages old leads when matching inventory comes up. | Leads that went cold last year |
| Clinics | Appointment Desk | Books and reschedules appointments over WhatsApp. | Last week's appointment chats |
| Clinics | No-show Reducer | Sends reminders the day before and asks patients to confirm. | Last month's no-shows |
| Clinics | Patient FAQ | Answers timings, fees and test-prep questions. Never gives medical advice. | Last 100 front-desk questions |
| Clinics | Report Notifier | Tells patients when lab reports are ready and how to collect them. | Last week's reports |
| Clinics | Review Requester | Asks satisfied patients for a Google review after their visit. | Last month's visits |
| Education | Admission Desk | Answers course and fee questions and books counselling calls. | Last season's enquiries |
| Education | Fee Reminder | Sends fee-due reminders to parents and logs payments. | Last term's fee register |
| Education | Absence Alert | Messages parents the same day a student is absent. | Last month's attendance |
| Education | Question Drafter | Drafts practice question sets with answer keys from a chapter. | A test your faculty already set |
| Education | Progress Remarks | Writes a personal remark for each student from the marks sheet. | Last term's report cards |
| Legal | Hearing Tracker | Checks eCourts for next hearing dates and alerts the team. | Last month's cause list |
| Legal | Clause Checker | Flags missing or risky clauses against your checklist. | Contracts you already reviewed |
| Legal | Notice Drafter | Drafts standard notices from your template and the facts. | Three notices you already sent |
| Legal | Client Intake | Collects facts and documents from new clients before the first meeting. | Your last five new matters |
| Legal | Time Logger | Turns emails and calendar events into billable time entries. | Last month's billing |
| Hospitality | Reservation Desk | Takes table and room bookings from WhatsApp and Instagram DMs. | Last weekend's booking chats |
| Hospitality | Review Replier | Replies to Zomato, Google and TripAdvisor reviews. | Your last 100 reviews |
| Hospitality | Specials Poster | Writes weekly offer and menu-special posts. | Last month's posts |
| Hospitality | Itinerary Builder | Builds a day-wise itinerary and quote from a traveller's brief. | Three trips you already quoted |
| Hospitality | Supplier Order | Sends daily purchase orders to suppliers from the stock count. | Last week's orders |
| Logistics | Shipment Tracker | Chases carrier updates and alerts you about delays. | Last month's shipments |
| Logistics | Export Doc Checker | Checks invoice, packing list and BL for mismatches. | Five shipments you already filed |
| Logistics | Freight Quote Collector | Requests quotes from forwarders and compares them. | Your last three RFQs |
| Logistics | POD Collector | Collects proof of delivery and updates the delivery sheet. | Last week's deliveries |
| Logistics | Driver Updates | Collects daily trip updates from drivers on WhatsApp. | Last week's trip log |
| Dev shops | Standup Summarizer | Turns daily standups in Slack into a client-ready update. | Last week's standups |
| Dev shops | Bug Triage | De-duplicates and labels incoming bugs and asks for repro steps. | Your last 100 issues |
| Dev shops | Timesheet Filler | Fills timesheets from commits and calendar events. | Last month's timesheets |
| Dev shops | Proposal Drafter | Drafts the proposal and SOW from discovery-call notes. | Three proposals you already sent |
| Dev shops | Docs Updater | Updates the README and API docs after each merge. | Your last ten merged PRs |

## 4. Website and product

One landing page whose job is to get a business to send one finished job. Three colour directions are on the design canvas: **A · Indigo** (white, indigo), **B · Midnight** (dark navy, teal), **C · Sand and emerald** (warm, serif). Same layout in all three.

| Section | Interaction |
| --- | --- |
| Hero with sample approval inbox | Approve / undo drafts, usage meter moves |
| Built for (12 industries) | — |
| How it works (4 steps) | — |
| Try a proof | Job tabs, run timer, hourly-cost slider, monthly value vs ₹2,499 |
| Agent catalogue | Search, sort, industry sidebar, detail panel, add to proof list, show all 60 |
| Proof list bar | Live count, hours back, monthly price |
| Integrations (12 tools) | — |
| Trust points | — |
| Pricing | Monthly / yearly toggle |
| FAQ | Accordion |
| Demo form | Not wired up yet |

After the site, the v1 app: customer dashboard (approval feed, usage meter, connected tools, billing) and an admin panel that runs demos and exports the proof report.

## 5. How it runs

1. **Trigger** in the customer's tools (new order, Friday 9 am timer, new review).
2. **n8n workflow** (one per agent) collects the data.
3. **LLM step**: n8n sends the text to a hosted model (Claude, GPT or Gemini).
4. **Approval**: backend saves a draft; customer approves in the dashboard or via Slack/WhatsApp.
5. **Action + meter**: n8n sends it; backend counts the task and logs its cost.

**Stack:** n8n in Docker on a small cloud VM · FastAPI + PostgreSQL · Next.js · Razorpay. Local Ollama on Kairo is for testing only. Private mode later = Tauri desktop app.

## 6. Pricing and unit economics (proposed)

| Plan | Price (₹/month, ex-GST) | Includes |
| --- | --- | --- |
| One agent | 2,499 | 1 agent, 300 tasks, approvals dashboard |
| Team of 5 | 9,999 | Any 5 agents, 1,500 pooled tasks |
| Extra tasks | 5 per task | Or the agent pauses |
| Setup | Free for first 10 customers | Done for you in week one |

Rule: LLM + WhatsApp + server cost per agent stays under a quarter of its price. Log cost per task from the first demo.

## 7. Go-to-market

Goal: 3 paying customers in 8 weeks.

1. Launch agents: **Report Runner**, **Approval Chaser** (agencies) and **COD Confirmer** (D2C).
2. List 20 warm prospects (alumni, IEEE contacts, family friends).
3. Ask each for one finished job and how long it took.
4. Rerun it and send a one-page proof report.
5. Offer a 7-day pilot with approvals on.
6. Convert to monthly; ask for one referral.

**Kill rule:** fewer than 5 of 20 agree to a demo, or none of the first 5 demos becomes a pilot → change the agents or niche.

## 8. Roadmap

| Phase | Dates | Work | Gate to move on |
| --- | --- | --- | --- |
| 1 · Validate | Dec 14 – Dec 27 | List 20 prospects, ask for finished jobs; build Report Runner on Kairo | 5 of 20 agree to a demo |
| 2 · Build and prove | Dec 28 – Jan 17 | Cloud n8n + FastAPI; build 3 launch agents; run 5 demos | At least 1 demo becomes a pilot |
| 3 · Pilot and charge | Jan 18 – Feb 7 | 7-day pilots, Razorpay, website live; convert to monthly | 3 paying customers |
| 4 · Grow | Feb 8 onward | Next agents by demand; register company + GST; private mode | — |

## 9. Risks and open questions

| Risk | Response |
| --- | --- |
| Free features from Tally, Zoho, Meta, Interakt | Stay on jobs they don't own; prove time saved on the customer's work |
| Look-alike marketplaces (IndiiAgent, ActionAgents) | Lead with proof demos and done-for-you setup |
| Customers won't share data | Sample data, NDAs, approvals, private mode later |
| LLM cost eats margin | Caps, cost per task, cheaper models for simple steps |
| Support during exams | Two founders split on-call; only 3 agents live |
| Wrong output sent to a client | Approval on by default; audit log |

**Open questions**

- [ ] Is "Proofwork" free as a domain and trademark?
- [ ] Register company + GST before or after the first paying customer?
- [ ] Which LLM gives the best cost per task for the 3 launch agents?
- [ ] Show the 57 "coming soon" agents publicly, or only to prospects?
