# Proofwork website

The marketing site and agent catalogue for Proofwork, styled after the Tabloid design (the "E · PROOF. (Sunday tabloid)" board in the design canvas): a red masthead, a news ticker, giant condensed headlines and agents pinned up as help-wanted clippings. It has 60 static agent pages and a lead form that saves to Neon Postgres. There is one paper-coloured theme; the Tabloid design has no dark version.

The first build followed the Signature design in `design/` (light and dark, glass panels, the seal). That version is in the git history at commit `7fca259`.

The agents themselves and the customer dashboard are not part of this repo yet. They come next, from `docs/proofwork-v1-plan.md`.

## What's in it

| Route | What it is |
| --- | --- |
| `/` | Home: masthead and ticker, hero with the "Caught on camera" race, Find yours (the agent matcher), Help wanted (the catalogue), the picked bar, Price check, You asked (FAQ), the claim form |
| `/agents/[id]` | One static page per agent (60), each with its own share image |
| `/privacy`, `/terms` | Draft placeholders, marked as drafts on the page |
| `/api/leads` | `POST` only. Validates, rate-limits, saves the lead, emails the founders |
| `/sitemap.xml`, `/robots.txt` | Generated from the agent list |
| `/dev/ui` | Component sheet for the Tabloid look. Returns 404 in production unless `SHOW_DEV_UI=1` at build time |

Stack: Next.js 16 (App Router), TypeScript, React 19, zod, Drizzle ORM with Neon. Styling is plain CSS: `app/globals.css` holds the Tabloid colour tokens and shared classes (`.tb-x` headlines, `.tb-clip` clippings, buttons, chips, fields), and each section has a CSS Module. Fonts are Archivo (one variable file; headlines squeeze it to 62% width) and Permanent Marker for the hand-lettered bits.

## Run it locally

You need Node 20 or newer (built and tested on Node 22).

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Open http://localhost:3000. With `DATABASE_URL` empty, the form still works: each lead is printed in the terminal instead of saved.

To save leads locally, point `DATABASE_URL` at any Postgres (a Docker container is fine) and create the tables:

```bash
npm run db:migrate
```

## Scripts

| Script | Does |
| --- | --- |
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Production build. Fails if `data/agents.json` is invalid |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (Next.js rules) |
| `npm run typecheck` | TypeScript, no output files |
| `npm test` | Unit tests (Vitest): formatting, pricing, data, lead validation, rate limit, agent matching |
| `npm run db:generate` | Write a new SQL migration to `drizzle/` after editing `lib/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run db:studio` | Browse the database in Drizzle Studio |

## Environment variables

All of them are in `.env.example`. Only `.env.example` is committed; `.env` and `.env*.local` are git-ignored.

| Variable | Needed | What for |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yes, once you have a domain | Canonical links, sitemap, share image URLs. On Vercel it falls back to the production `*.vercel.app` URL |
| `DATABASE_URL` | Yes in production | Neon connection string. Without it in production the form returns an error rather than losing leads silently |
| `IP_HASH_SALT` | Yes in production | Any long random string. Visitor IPs are stored only as a salted hash for rate limiting |
| `ANTHROPIC_API_KEY` | Optional | Lets the agent matcher use Claude. Without it the matcher uses word matching. Read at build time too: the matcher's privacy line changes with it, so redeploy after adding it |
| `MATCH_DAILY_LIMIT` | Optional | Most Claude matches per 24 hours across all visitors (default 500). Past it, everyone gets word matching |
| `RESEND_API_KEY` | Optional | Turns on the founders' email for each new lead |
| `FOUNDERS_EMAIL` | With Resend | Comma-separated addresses to notify |
| `RESEND_FROM` | Optional | Sender on a domain you verified in Resend. Empty means Resend's test sender, which can only email the Resend account owner |
| `SHOW_DEV_UI` | Optional | `1` at build time keeps `/dev/ui` live in production |

## Where to change things

| To change | Edit |
| --- | --- |
| Agents | `data/agents.json`. The build checks it with zod (unique ids, every niche exists, every pack agent exists) and fails with a readable message if something's off |
| The three packs under Price check | `PACK_IDS` in `lib/agents.ts` |
| The masthead word | `MASTHEAD` in `lib/site.ts`. The design prints "Proof."; the site prints "Proofwork." until the name is settled. Header, footer and share images follow it |
| Ticker lines | `TICKER` in `components/site/Header.tsx` |
| Prices | `lib/pricing.ts`. Every price on the site reads from it. The proof list counts each full five as the ₹9,999 bundle and the rest at ₹2,499. Yearly is 10 months, shown per month. The ₹ / $ switch uses the fixed rate `FX_INR_PER_USD` (83) in `lib/format.ts`, and the page prints that rate. The ticker's "From ₹2,499" and "Five for ₹9,999" are typed out in `Header.tsx`, so change those by hand |
| Sample jobs in the hero race | `JOBS` in `components/home/RaceCard.tsx`. These are example numbers, and the card says so |
| FAQ | `FAQS` in `components/home/Faq.tsx`. The same list feeds the FAQ structured data on the home page |
| The agent matcher | `lib/match.ts`. `GROUPS` lists words that mean the same thing (add the words your customers use), `PHRASES` catches multi-word ones like "cash on delivery", and `SUGGESTIONS` holds the three tappable examples per team type. `tests/match.test.ts` checks that typical phrasings find the right agent, so add a case when you add words |
| Colours | Tokens at the top of `app/globals.css`. The design's red `#FF3B1F` is only 3.1:1 on paper and 3.6:1 under white text, so it's kept for big headlines, fills and outlines. Small red text and red surfaces with white text use `--red-ink` (`#D0250C`, 4.6:1 on paper, 5.3:1 with white), which is why the masthead is a shade deeper than the design |

## Promises the Tabloid copy makes

The Tabloid design brought new lines and offers, and they're live as written. Check each one is true before launch:

- Prices in US dollars at a fixed ₹83 = $1 (the ₹ / $ switch under Price check).
- "Refer a business: you both get a month free."
- "Any 5 agents, swap monthly" and the Agency, D2C and CA firm packs at ₹9,999 each.
- "First 10 teams free!" on the claim form.
- Ticker: "No proof, no pay", "Approval on every action", "Made in Kerala", "Cancel any month".
- Masthead: "60 AI agents · free proof inside · Thrissur" and the footer's "Printed in Thrissur, Kerala".

The design's footer also links "Partners get 20%". There's no partner page or programme yet, so the site leaves that link out.

## Placeholders to replace before launch

These show on the site in [BRACKETS] on purpose.

| Placeholder | Where |
| --- | --- |
| `[CONTACT EMAIL]` | `lib/site.ts`. Used in the footer, privacy and terms |
| `[COMPANY LEGAL NAME]`, `[REGISTERED ADDRESS]` | `app/privacy/page.tsx`, `app/terms/page.tsx` |
| `[GSTIN]` | `app/terms/page.tsx` |
| `[DATE]` | Both legal pages ("Last updated") |
| `[DATA RETENTION PERIOD]` | `app/privacy/page.tsx` |
| `[DATA REGION]` | `components/home/Faq.tsx` ("Where does my data go?", where agents store customer data) |
| `[CONFIRM REGIONS AND PROCESSORS]` | `app/privacy/page.tsx` (Neon and Vercel regions, Resend) |
| `[DESCRIBE HOW PROOF FILES ARE HANDLED…]` | `app/privacy/page.tsx` |
| `[ADD THE RIGHTS AND GRIEVANCE OFFICER DETAILS…]` | `app/privacy/page.tsx` (DPDP Act, 2023) |
| `[CONFIRM CONFIDENTIALITY / NDA TERMS]`, `[LIMITATION OF LIABILITY CLAUSE]`, `[GOVERNING LAW AND JURISDICTION…]` | `app/terms/page.tsx` |
| The "Draft, replace before launch" banner | `components/legal/LegalPage.tsx`. Remove once a lawyer has reviewed both pages |

Some copy goes live exactly as written unless you change it:

- the ₹2,499 and ₹9,999 prices
- "Free for the first ten teams" and "We reply within two working days"
- the plan features: 300 tasks a month, 1,500 shared tasks, Slack or WhatsApp approvals, weekly time-saved report, priority WhatsApp support, private mode
- "Made in Thrissur, Kerala" in the footer

"Proofwork" is still a working name.

## How the agent matcher works

The "Find your agent" section asks two questions: what kind of team the visitor is, and what takes their team the most time, in their own words. It then shows up to three agents, strongest first, each with a line on why it fits.

With `ANTHROPIC_API_KEY` set, the page sends the visitor's words and team type to `POST /api/match`. The route asks Claude (`claude-opus-5-5` at low effort, set in `lib/claude-match.ts`) to pick from the 60 agents. Claude restates the problem in one sentence and gives a one-line reason per agent. The answer must follow a fixed schema that only allows real agent ids, so it can't invent an agent. The prompt tells Claude to treat the visitor's text as data and to promise nothing beyond what each agent does.

Nothing the visitor types is stored. By our estimate each match costs about 1 to 2 US cents at Claude Opus 5.5's prices ($4 per million input tokens, $20 per million output). The catalogue part of the prompt is cached, which keeps repeat requests cheap. To keep the bill bounded, each IP gets 20 Claude matches per 10 minutes, and all visitors together get `MATCH_DAILY_LIMIT` per day (default 500). Set a monthly spend limit in the Anthropic Console as well.

Without a key, past a limit, or if Claude errors, is slow (over 20 seconds) or declines, the word matcher in `lib/match.ts` answers instead, so the section always works. It folds plurals and synonyms together ("bills" and "invoices", "CVs" and "resumes"), ignores filler words, and weights rare words above common ones. In both modes, agents built for the chosen team type get a boost, and if nothing fits, the visitor is offered a custom agent with their words copied into the lead form.

## How the lead form works

1. The form checks the email and job in the browser first (`lib/lead-rules.ts`).
2. `POST /api/leads` rejects cross-site requests, non-JSON bodies and bodies over 10 KB.
3. It counts the IP's recent attempts in the `lead_attempts` table: 5 per 10 minutes, then `429`. IPs are stored as salted SHA-256 hashes and rows older than a day are cleared.
4. zod validates the body again (`lib/lead-schema.ts`). Unknown agent ids are dropped.
5. A filled honeypot field gets a normal-looking `201` and nothing is stored.
6. The lead goes into the `leads` table: `id`, `email`, `job_description`, `picked_agent_ids[]`, `created_at`, `user_agent`.
7. After the response is sent, the founders get an email if Resend is set up. A failed email is logged and never fails the request.

Picks on the proof list live in the visitor's browser (`localStorage` key `pw:picks`) and go to the API with the form.

## Checks run before handover

All of these were run against a production build (`next build` and `next start`):

- Lighthouse, mobile preset: home 97 Performance, 100 Accessibility, 100 Best Practices, 100 SEO, with no layout shift while the fonts load; agent page 98 / 100 / 100 / 100. Privacy and terms score 66 on SEO only because they're deliberately `noindex` while they're drafts.
- axe-core on home (with the race run, an agent hired, dollars switched on and the matcher showing results), an agent page, privacy, terms and the 404, at 1440px and 360px: 0 violations.
- Text contrast measured against the rendered background: everything at 4.5:1 or above (3:1 for large text).
- No horizontal scrolling at 360px on any page.
- An end-to-end browser script clicked through every interactive part. It covered the race card, filters with URL sync, "Turn over" to all 60, hiring agents and the picked bar (price, persistence, staying stuck to the bottom), and both Price check switches, mouse and keyboard. It also covered the FAQ, form validation, the agent pages and the 404. A second script walks the agent matcher (team pick, typed and suggested answers, no match, hire, details, start over, the handoff to the lead form), and a third checks its Claude path against a stand-in API. The lead form's success and error states were checked against a real Postgres 16.
- The lead API against a real Postgres 16: valid, invalid, honeypot, bad JSON, wrong content type, cross-origin, `GET`, and the rate limit.
- With `prefers-reduced-motion`, every animation is off (rolling words, ticker, card lifts, button wobble, the race bars and ring) and the race shows its result at once.

`npm audit` reports nothing for production dependencies. It flags a moderate issue in esbuild through `drizzle-kit`, which only affects the dev tool's local server.

## Deploy to Vercel

You'll click through three dashboards: Neon (database), Vercel (hosting), and optionally Resend (email). Dashboard labels change now and then, so if a button name doesn't match exactly, look for the closest one.

### 1. Put the code on GitHub

Create an empty private repository on GitHub, then from this folder:

```bash
git add -A
```

```bash
git commit -m "Proofwork website"
```

```bash
git remote add origin https://github.com/YOUR-USER/YOUR-REPO.git
```

```bash
git push -u origin main
```

### 2. Create the database (Neon)

1. Sign in at https://console.neon.tech and click **New project**.
2. Name it `proofwork`. For region, pick the one closest to India (Asia Pacific, Singapore, unless a Mumbai region is offered). Create it.
3. On the project dashboard, click **Connect**. Keep the pooled connection selected and copy the connection string. It starts with `postgresql://` and ends with `?sslmode=require`. This is your `DATABASE_URL`.
4. Create the tables. The simplest way: open **SQL Editor** in the Neon sidebar, paste the contents of `drizzle/0000_init.sql`, click **Run**, then do the same with `drizzle/0001_match_bucket.sql`. (Or from your computer: `DATABASE_URL="…" npm run db:migrate`.)
5. Check that **Tables** now lists `leads` and `lead_attempts`.

### 3. Create the Vercel project

1. Sign in at https://vercel.com and click **Add New… → Project**.
2. Under **Import Git Repository**, pick the repo from step 1 (connect GitHub if asked) and click **Import**.
3. Framework Preset should say **Next.js**. Leave the build and output settings alone.
4. Open **Environment Variables** and add:
   - `DATABASE_URL`: the Neon string from step 2
   - `IP_HASH_SALT`: a long random string (run `openssl rand -hex 32`, or mash the keyboard for 40+ characters)
   - `NEXT_PUBLIC_SITE_URL`: leave it out for now; add it once you have a domain
5. Click **Deploy**. The first build takes a minute or two and builds all 60 agent pages.
6. Open the `*.vercel.app` link, send yourself a test lead from the form, and check that it appears in Neon under **Tables → leads**.

Optional but worth it: in the Vercel project, go to **Settings → Functions** and set the function region to the one nearest your Neon database (Singapore, `sin1`, if Neon is in Singapore). The lead form round trip gets faster.

### 4. Claude for the agent matcher (optional)

1. Sign in at https://console.anthropic.com, add billing, then **Settings → API keys → Create key**. Copy it.
2. In **Settings → Limits**, set a monthly spend limit you're comfortable with.
3. In Vercel: **Settings → Environment Variables**, add `ANTHROPIC_API_KEY`. Optionally add `MATCH_DAILY_LIMIT` (default 500 matches a day).
4. Redeploy (**Deployments**, three-dot menu on the latest one, **Redeploy**). The matcher's note under its heading should now say answers go to Claude. Try a few odd phrasings, like "parties ke bills tally mein chadhana".

### 5. Email notifications (optional, Resend)

1. Sign up at https://resend.com, then **API Keys → Create API Key** (sending access is enough). Copy it.
2. In Vercel: **Settings → Environment Variables**, add `RESEND_API_KEY` and `FOUNDERS_EMAIL` (comma-separated addresses).
3. Until you verify a domain, Resend's test sender can only email the address you signed up with. To email anyone: in Resend, **Domains → Add Domain**, add the DNS records it shows, wait for **Verified**, then set `RESEND_FROM` to something like `Proofwork <leads@yourdomain.in>`.
4. Redeploy so the new variables apply: **Deployments**, the three-dot menu on the latest one, **Redeploy**.

### 6. Your domain (when you have one)

1. Vercel project → **Settings → Domains → Add**, type the domain, and follow the DNS instructions it shows.
2. Add `NEXT_PUBLIC_SITE_URL=https://yourdomain.in` under **Environment Variables** (no trailing slash), then redeploy. Canonical links, the sitemap and share images will use it.
3. Optional: submit `https://yourdomain.in/sitemap.xml` in Google Search Console.

### After launch

- Replace the placeholders listed above and remove the draft banner on the legal pages.
- Each push to `main` deploys to production. Other branches get preview URLs.
- Leads live in Neon. Browse them in the Neon **Tables** view, or run `npm run db:studio` with `DATABASE_URL` set.

## Font licences

Archivo is under the SIL Open Font License 1.1 and Permanent Marker under the Apache License 2.0. The site loads both through `next/font`. The TTF files in `assets/fonts/` only draw the share images. The Archivo ones are static cuts of the variable font (condensed black, medium and bold), trimmed to Latin plus ₹. Permanent Marker is the published file. Their licence files sit next to them.
