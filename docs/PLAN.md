# Interview Simulation PWA: Product Plan, Architecture and Antigravity Playbook

Prepared for Sandy · 13 December 2026 · Status: Proposed, awaiting your decisions

Labels used: **\[Fact\]** comes from a source listed at the end, **\[Assumption\]** is unverified, **\[Rec\]** is my recommendation.

## 1. Vision, problem and users

**Vision \[Rec\]:** A student picks a target role and recruitment style, goes through the same chain of rounds they would face, and leaves knowing exactly which round would have stopped them and what to practise next.

**Problem \[Assumption\]:** Preparation is scattered across aptitude sites, coding sites and videos. Students rarely practise the whole chain under time pressure and cutoffs.

| Persona | Situation | Needs |
| --- | --- | --- |
| Final-year student | Campus drives in months, weak at aptitude | Company-style mocks, topic gaps |
| Off-campus fresher | Keeps failing at the online test or communication round | Timed simulations, spoken practice |
| Developer aspirant | Targets product companies | Coding, debugging, design rounds |
| Non-CS graduate | Applying to service or support roles | Aptitude, English, HR |

## 2. Challenging the idea

- **Crowded market.** Company-pattern mock tests already exist. "We have aptitude tests" is not a selling point.
- **Content is the real product.** The code is the easier half. Wrong answers destroy trust.
- **Patterns change by drive.** Every template needs a "last verified" date and a disclaimer.
- **Leaked questions are a trap.** Copying real test questions risks copyright and confidentiality problems. Learn the topics and write original questions.
- **Seasonal usage.** Students leave after placement, so subscriptions churn. College partnerships may matter more.
- **Cheating.** A web app cannot stop a second phone. Call it practice, never certification.
- **Scope.** All rounds plus AI plus institutions at once will not ship. Build a few round engines and reuse them.

## 3. Competitors

| Product | Strength | Weakness or gap | Price signal |
| --- | --- | --- | --- |
| IndiaBix | Large free aptitude bank | Practice bank, not a guided plan | Free |
| PrepInsta | Company patterns for mass recruiters | Full mocks behind paid Prime | About ₹499–999 per a third-party listing |
| PlacementPreparation.io | Company mocks and patterns | Its comparisons rank itself | Free and paid |
| HackerRank | Coding tests, AI mock interviews | Little aptitude | Free practice; AI mock limits not checked |
| Unstop | Aptitude, coding, hiring drives | Not mainly a prep pathway | Free access listed |
| Greenroom | AI voice mock interviews | Interview round only | Vendor states 1 free session a month |

Most of this comes from vendor blogs, so sign up and test each one before deciding.

**Differentiation \[Rec\]:**

1. Full pipeline with section cutoffs, elimination and resume-where-you-left.
2. One report: "You would likely have stopped at round 3, because of these topics."
3. Spoken and written communication practice inside the same pipeline.
4. Mobile-first and tolerant of bad networks.
5. Visible "last verified" date and sources on every template.

I have not verified that no competitor offers a full chain. Test this first.

## 4. Every round, and the engine that runs it

You do not need 20 separate modules. Eight engines cover them all.

| # | Round | Engine | Seen at \[Fact unless marked\] | Stage |
| --- | --- | --- | --- | --- |
| 1 | Resume screening | Upload + checklist | Infosys | 2 |
| 2 | Quantitative, logical, verbal aptitude | MCQ | TCS, Infosys, Wipro, Accenture | 1 |
| 3 | Data interpretation, analytical | MCQ | \[Assumption\] common | 1 |
| 4 | Puzzles | MCQ / numeric | TCS, Accenture | 1 |
| 5 | Pseudocode and output prediction | MCQ | Infosys, Accenture, Zoho | 1 |
| 6 | Technical MCQ (OOP, DBMS, OS, CN, web, cloud, security) | MCQ | TCS, Accenture | 1 |
| 7 | Coding | Code | TCS, Zoho, Amazon | 1 |
| 8 | Code debugging | Code | Amazon | 2 |
| 9 | SQL | SQL | \[Assumption\] common | 2 |
| 10 | Work style and behavioural test | Scenario | Amazon | 2 |
| 11 | Work simulation / situational judgement | Scenario | Amazon | 2 |
| 12 | Essay and email writing | Written | Wipro, TCS | 2 |
| 13 | Communication and spoken English | Speech | Accenture | 2 |
| 14 | Group discussion | Discussion (solo timed response first) | Capgemini, select roles | 3 |
| 15 | Game-based cognitive test | Mini-games | \[Assumption\] | 3 |
| 16 | Machine coding / build a project | Project | Zoho | 3 |
| 17 | Technical interview and project discussion | Interview | All of the above | 1 text, 3 voice |
| 18 | System design (LLD/HLD) | Interview | \[Assumption\] mostly product firms | 3 |
| 19 | Managerial round | Interview | TCS | 2 |
| 20 | Bar raiser / leadership principles | Interview | Amazon | 3 |
| 21 | Case study | Interview | \[Assumption\] consulting and analyst roles | 3 |
| 22 | HR interview | Interview | All of the above | 1 |

## 5. What candidates report

I searched for Reddit posts, but my searches returned no usable Reddit threads and I did not search other social networks directly. The findings below come from Naukri Code360, Naukri Campus and placement sites. They are self-reported, often from 2020–2022, and patterns may have changed.

| Company style | Reported flow | Themes reported (paraphrased) |
| --- | --- | --- |
| TCS | NQT (aptitude, programming logic, coding) → technical → managerial → HR | Projects, Java/C basics, OOP, DBMS, merge sort, "why TCS" |
| Infosys | Online test → technical → HR | Reasoning, maths, verbal, pseudocode, puzzles, short writing |
| Accenture | Cognitive + technical → coding → communication → technical/HR | Networking, cloud, pseudocode, project follow-ups, conflict scenarios |
| Capgemini | Aptitude → coding/technical → group discussion (some roles) → technical → HR | Core subjects, project, problem solving |
| Wipro | Written (aptitude, coding, essay) → technical → HR | Aptitude, verbal, 2 coding problems |
| Zoho | Aptitude + C output → coding → build task → technical → HR | Pointers, strings, matrices, puzzles, "why Zoho" |
| Amazon SDE-1 | Online test (coding, debugging, work style, reasoning) → DSA interviews | Kth largest element, DBMS/SQL/OOP, leadership principles |

**Research pipeline \[Rec\]:** keep a `research_notes` table with company, round, topic, difficulty, source URL and date seen. A human reads posts and records topics. Do not auto-scrape Reddit or LinkedIn without permission under their terms. Writers then create original questions. Show templates as "TCS-style", with a "not affiliated" line.

## 6. Feature hierarchy and user journey

- **Learn:** topic practice, explanations, bookmarks, mistake review.
- **Simulate:** template catalogue, round engines, cutoffs, final report.
- **Improve:** topic weaknesses, trends, recommendations.
- **Manage:** question bank, template builder, reports, audit log.
- **Later:** institutions, batches, payments, AI interviewer.

**Journey:** Landing → sign up → pick role, graduation year and target companies → 10-minute diagnostic → dashboard → choose simulation → details (rounds, time, cutoffs) → device check → rounds → report → practise weak topics → retake.

## 7. Simulation architecture

A **template** holds ordered **rounds**. Each round has an engine, duration, question rules (for example 5 easy, 10 medium, 5 hard from topic X), cutoffs and a progression rule. Starting a simulation freezes a copy of the template and exact question versions, so later edits never change an old attempt.

```
attempt: NOT_STARTED → IN_PROGRESS → COMPLETED | ELIMINATED | ABANDONED
round:   LOCKED → AVAILABLE → ACTIVE → SUBMITTED → SCORED → PASSED | FAILED
```

| Rule | Practice mode | Assessment mode |
| --- | --- | --- |
| Timer | Optional | Server-enforced |
| Failed round | Retry immediately | Simulation ends; can continue as practice |
| Restart | Any time | New question set after 24 hours |
| Explanations | Instant | After the round |
| Counts toward readiness | Lightly | Fully |

**Readiness model \[Rec\]:** topic score = accuracy weighted by difficulty, recent attempts counting more. Show "not enough data" below 10 answers. Show bands (Needs work, Developing, Interview-ready for this template) with the formula. Never show a hiring probability.

## 8. MVP and stages

**Stage 1, MVP:** email and Google login; aptitude, technical MCQ and coding (Python, Java, C, C++, JavaScript); HR and technical interview as text with a model answer and self-rating checklist; 3 templates (Service IT, Zoho-style, Product SDE); report and dashboard; admin question CRUD and CSV import; installable PWA with answer recovery.

**Content target:** 600 reviewed MCQs, 40 coding problems with hidden tests, 50 interview prompts.

**Stage 2:** scenario, written, SQL, debugging and speech engines; more templates; push reminders; analytics; optional AI written feedback.

**Stage 3:** AI voice interviewer, group discussion, system design, institutions, payments.

**Expensive or risky:** code execution (security), voice AI (cost, latency, accuracy), content (time), institutions (support load).

## 9. Architecture decision record

**Context:** small team, low budget, timed exams, untrusted code, avoid mandatory paid APIs.

| Option | Complexity | Cost | Verdict |
| --- | --- | --- | --- |
| A. React + Vite PWA + Supabase + separate Judge0 server | Medium | Low | **Chosen** |
| B. Next.js + Supabase | Medium | Low | Good for SEO, but the exam UI is a client app |
| C. Firebase | Low | Usage-based | Relational analytics are awkward |
| D. Custom Node API + Postgres on a VPS | High | Low cash, high time | You would rebuild auth, access rules and backups |

**Trade-off:** A gives auth, Postgres and row-level security at once. The cost is some Supabase lock-in and business logic in Edge Functions and SQL. The landing page can be prerendered or built separately for SEO.

**Stack:**

- Frontend: React, TypeScript, Vite, Tailwind, shadcn/ui, React Router, TanStack Query, Zod, Dexie (IndexedDB), CodeMirror 6 (lighter than Monaco on phones), Recharts, vite-plugin-pwa.
- Backend: Supabase Postgres, Auth, Storage, Edge Functions, cron.
- Hosting: Cloudflare Pages.
- Code runner: Judge0 CE on its own VPS.
- Monitoring: Sentry and a privacy-friendly analytics tool.

**Code execution \[Fact\]:** Judge0 versions below 1.13.1 had critical sandbox escapes, fixed in April 2024. The public Piston API has needed authorization since 15 February 2026. So self-host Judge0 1.13.1 or later: isolated server, no sandbox network, private API with a token, firewall open only to your proxy, tight CPU and memory limits, no database credentials on that machine. Because Edge Function outbound IPs are not a safe firewall rule, put a small authenticated proxy or tunnel in front of it. Check the repository's host requirements (cgroup settings) before buying a server.

```
PWA (Cloudflare Pages)
  | HTTPS + user token
Supabase: Auth | Postgres + RLS | Edge Functions | Storage
                                  | secret token
                              Runner proxy → Judge0 workers (isolated VPS)
```

## 10. Database design

| Entity | Key fields | Relationships |
| --- | --- | --- |
| profiles | id, name, role, grad\_year, target\_role | 1 per auth user |
| topics | id, category, name, parent\_id | tree |
| questions | id, type, status, current\_version\_id | many versions |
| question\_versions | body, options, difficulty, seconds, hash | belongs to question |
| answer\_keys | version\_id, correct, explanation, rubric | **no student access** |
| test\_cases | version\_id, input, expected, is\_hidden | hidden ones server-only |
| tags, question\_tags | tag, question\_id | many-to-many |
| templates | slug, company\_style, verified\_on, sources | has rounds |
| template\_rounds | order, engine, minutes, rules, cutoff | belongs to template |
| attempts | user, template, mode, status, snapshot | has round\_attempts |
| round\_attempts | status, started\_at, expires\_at, score | has items |
| attempt\_items | question\_version, position, marked | fixed question set |
| answers | item\_id, value, revision, received\_at | unique per item |
| code\_submissions | item\_id, language, source, verdict, runtime | history |
| topic\_stats | user, topic, attempts, score | derived |
| content\_reports | question, user, reason | review queue |
| push\_subscriptions | user, endpoint, keys | Stage 2 |
| audit\_logs | actor, action, target, time | append-only |

**Institutions:** add a nullable `org_id` on profiles and templates now. Build the screens in Stage 3.

**Question quality:** draft → reviewed by a second person → published → flagged → retired. Block exact duplicates by hash, find near-duplicates with `pg_trgm`, and recalibrate difficulty after about 50 attempts. AI-drafted questions go through the same review; verify coding answers by running a reference solution.

## 11. Server API and screens

| Function | Does |
| --- | --- |
| start\_attempt | Freezes template, picks questions |
| start\_round | Sets expires\_at, returns questions without answers |
| save\_answers | Batch upsert by revision; safe to repeat |
| submit\_round | Idempotent; scores on server |
| run\_code | Sample tests only, rate limited |
| submit\_code | Hidden tests, returns verdict |
| get\_report | Scores, topics, next steps |
| admin\_import | Validates CSV, creates drafts |

**Routes:** `/`, `/auth`, `/onboarding`, `/dashboard`, `/simulations`, `/simulations/:slug`, `/attempt/:id/round/:n` (MCQ, code, interview views), `/attempt/:id/report`, `/practice`, `/profile`, `/settings`, `/admin`, `/admin/questions`, `/admin/templates`.

**Design direction \[Rec\]:** calm exam-room interface. One accent colour, strong type scale, no decorative gradients. During a round, hide navigation and show only timer, question, palette and save status. On phones the palette is a bottom sheet and coding uses Problem / Code / Output tabs.

## 12. PWA and unreliable networks

| Case | Handling |
| --- | --- |
| App shell | Precache with Workbox; code-split the editor and admin |
| Practice offline | Download chosen practice packs, which may include answers |
| Refresh or closed tab | Restore from IndexedDB, then reconcile with server |
| Network drops mid-test | Keep answering; queue saves; show "Saved on device" |
| Retry | Sync on reconnect and app open; Background Sync only as a bonus |
| Timer | Server sends expires\_at and server time; client shows the offset-corrected countdown |
| Duplicate submit | Idempotency key plus unique constraints |
| Late sync | Accept only if the server receives it before expiry plus 60 seconds |
| Updates | Prompt to reload, never during a round |
| Push | Ask only after a useful moment; iOS web push needs an installed app |

**Honest limit:** a timed assessment cannot both trust nothing from the device and accept unlimited offline time. Device timestamps can be faked, hence the grace window. Code runs need a connection.

## 13. Security, scale and privacy

- RLS on every table; test that student A cannot read student B.
- Answer keys and hidden tests never reach the browser in assessment mode.
- Roles set server-side only; MFA for admins.
- Zod validation and rate limits on every function.
- Service keys only on the server.
- Code runner queue, per-user limits, and a "runner busy" state for drive-season spikes.
- Backups: Supabase Free has none, so run a nightly `pg_dump` and test a restore.
- Tab-switch logging is a signal, not proof of cheating.
- Collect little data, offer account deletion, delete voice recordings by default. Get advice on India's DPDP obligations, especially for users under 18.

## 14. AI features

| Feature | Value | Cost and risk | Decision |
| --- | --- | --- | --- |
| Weakness detection and recommendations | High | Free: plain SQL rules | Stage 1, no AI |
| Explanations drafted by AI, reviewed by humans | High | Low, one-time | Stage 1 |
| HR and written answer feedback | Medium–high | Per call; can be inconsistent | Stage 2, optional |
| Dynamic follow-up questions | Medium | Latency, prompt abuse | Stage 2 |
| Resume-based questions | Medium | Personal data | Stage 3, with consent |
| Voice interviewer | High if good | Highest cost and latency | Stage 3, prototype first |
| Pronunciation scoring | Uncertain | Accuracy varies by accent | Research only |

Put any model behind one `ai_feedback` function so providers can change. Free tiers have limits and data-use terms that you must check.

## 15. Infrastructure cost estimates

**\[Fact\]** Supabase Free includes 500 MB database and 50,000 monthly active users, pauses after a week of inactivity and has no backups. Pro starts at $25 a month.

**\[Assumption\]** monthly ranges, excluding AI and content labour:

| Monthly users | Setup | Estimate |
| --- | --- | --- |
| Development | Free tiers, local Judge0 | $0 |
| Up to 500 | Supabase Free, one small VPS, domain | $7–20 |
| 1,000–10,000 | Supabase Pro, 2–4 vCPU runner, email | $45–100 |
| 10,000–50,000 | Larger database, 2–4 runners | $150–450 |

Concurrency during placement season drives runner cost more than monthly users. Load-test before a college pilot.

**Business model \[Rec\]:** free in Stage 1; later premium mocks and feedback, then college batches. Validate with 30 students before building payments.

## 16. Roadmap

Assumes 2–3 people at about 20 hours a week each.

| Week | Dates | Deliverable | Done when |
| --- | --- | --- | --- |
| 1 | 14–20 Dec | Interview 10 students, wireframes, repo, rules | Decisions approved |
| 2 | 21–27 Dec | Schema, RLS, auth, onboarding | Access tests pass |
| 3 | 28 Dec–3 Jan | Admin bank and CSV import | 100 questions loaded |
| 4 | 4–10 Jan | MCQ engine, server scoring | Survives refresh and offline |
| 5 | 11–17 Jan | Judge0 and coding workspace | Hostile code tests contained |
| 6 | 18–24 Jan | Pipeline, cutoffs, interview text rounds | One full simulation works |
| 7 | 25–31 Jan | Reports, dashboard, PWA polish | Installs on Android |
| 8 | 1–7 Feb | Security review, load test, 20-student beta | No critical bugs |
| Stage 2 | 8 Feb–30 Apr | New engines and templates | Beta feedback applied |
| Stage 3 | May onwards | Voice AI, institutions, payments | Demand proven |

Content writing runs in parallel every week. It is the most likely thing to slip.

## 17. Antigravity playbook

Use Planning mode, review each plan before approving, and commit after every phase.

**Step 1.** Save this doc as `docs/PLAN.md` (export as Markdown). Create `AGENTS.md`:

```
# Project rules
Read docs/PLAN.md before any task.
Stack: React, TypeScript strict, Vite, Tailwind, shadcn/ui, Supabase, Dexie, vite-plugin-pwa.
- Plan first. Wait for my approval before writing code.
- One phase at a time. No features outside the phase.
- Never send answer keys or hidden test cases to the client.
- All scoring and timing on the server.
- RLS on every table, with tests.
- Schema changes only through migration files.
- Never execute user code outside the Judge0 server.
- No secrets in the repo.
- Mobile-first, WCAG AA, every screen has loading, empty and error states.
- After each task: run lint, type check, tests, and report what failed.
```

**Step 2.** Paste one prompt per phase.

```
Phase 1: Scaffold the app per PLAN.md sections 9 and 11: routes, layout, design tokens, Supabase client, PWA manifest. No business logic. Show the plan first.
```

```
Phase 2: Write Supabase migrations for section 10, RLS policies, email and Google auth, onboarding. Add tests proving students cannot read answer_keys, hidden test_cases or other users' data.
```

```
Phase 3: Build admin question management with versioning, review status, CSV import with validation and duplicate detection.
```

```
Phase 4: Build the MCQ engine: start_attempt, start_round, save_answers, submit_round. Add timer sync, palette, mark for review, IndexedDB queue. Test offline, refresh, double submit and expiry.
```

```
Phase 5: Add run_code and submit_code against Judge0 through the proxy, and a CodeMirror workspace. Add rate limits. Test infinite loops, fork bombs, huge output and network access.
```

```
Phase 6: Add the template pipeline with cutoffs and practice/assessment modes, then text interview rounds with self-rating.
```

```
Phase 7: Build the report, dashboard and readiness bands per section 7. Then PWA update prompt and performance pass.
```

```
Phase 8: Audit the app against section 13. List problems by severity. Do not fix until I approve.
```

## 18. Decisions for you

1. **Audience first:** service-company freshers (my pick) or product-company developers?
2. **Coding in MVP:** yes, with about a week for Judge0 (my pick), or MCQ-only launch?
3. **Team and hours:** who builds and who writes questions?
4. **Offline rule:** is a 60-second grace window acceptable?
5. **Monetisation:** free MVP (my pick)?
6. **AI:** none in MVP (my pick)?
7. **Name and branding:** is this a TrueSynk product or a separate brand?

## Sources

- [TCS experiences, Code360](https://www.naukri.com/code360/interview-experiences/tata-consultancy-services-tcs/interview-experience-by-sarthak-mishra-software-developer-oct-2020-exp-0-2-years-2)
- [TCS managerial round, Naukri Campus](https://www.naukri.com/campus/career-guidance/?p=739)
- [Infosys, Accenture and TCS comparison](https://techscreen.app/articles/tcs-infosys-accenture-interview-process-2026)
- [Accenture process, Unstop](https://unstop.com/blog/accenture-recruitment-process)
- [Capgemini process](https://www.cynchrony.in/resources/blogs/capgemini-interview-process-for-freshers)
- [Company patterns incl. Wipro](https://bodhasoft.com/blog-detail/companies-and-their-placement-patterns)
- [Zoho experience](https://www.naukri.com/code360/interview-experiences/zoho-corporation/zoho-interview-experience-by-on-campus-aug-2020-781)
- [Amazon experience](https://www.naukri.com/code360/interview-experiences/amazon/amazon-interview-experience-sde-1-jan-2021-exp-0-2-years-993)
- [Placement site comparison](https://placd.in/blog/best-placement-preparation-websites-india-2026)
- [Mock interview platforms](https://usegreenroom.app/blog/best-mock-interview-websites-india)
- [Judge0 vulnerabilities](https://tantosec.com/blog/judge0/)
- [Piston repository](https://github.com/engineer-man/piston)
- [Supabase pricing summary](https://fastero.com/blog/supabase-pricing)
- [Antigravity rules guide](https://pasqualepillitteri.it/en/news/29239/how-to-use-google-antigravity-complete-guide)

## 19. Launch plan v2: aptitude first, ₹0

**This section overrides sections 8, 14, 15, 16 and 17 wherever they differ.**

### What makes it different

Generated questions, sectional timers, cutoffs and speed-accuracy charts already exist on other free sites, so none of them is unique alone. The bet is one loop: **diagnose why you lose marks, then fix it.** I have not checked every competitor, so treat uniqueness as something to test.

| Feature | What the student gets | Cost |
| --- | --- | --- |
| Mistake DNA | Each wrong option is tagged: wrong formula, calculation slip, misread, trap, guess. The report says which one costs most | Free, rules only |
| Revenge queue | A missed question returns after 1, 3 and 7 days with new numbers | Free |
| Skip-or-solve trainer | 20 seconds to decide whether a question is worth attempting | Free |
| Marks-lost replay | Timeline showing where time was wasted and which skips would have cleared the cutoff | Free |

Quant questions come from server-side generators (template, random numbers, computed answer, one wrong option per mistake type). Unit-test every generator. Logical and verbal questions are written by hand.

### Scope

- **Live:** quant, logical, verbal; topic practice; one timed aptitude mock with sectional cutoffs; report; the four features above.
- **Coming soon:** technical, coding, communication, HR and other rounds as locked cards with a "Notify me" vote. Build the most requested next.
- **Not now:** code runner, AI calls, payments, institutions. Keep only a `plan` field on profiles, default `free`.

**Extra tables:** `generators`, `mistake_events`, `review_queue`, `round_interest (user_id, round_slug)`.

### Zero-cost stack

| Need | Free choice | Catch |
| --- | --- | --- |
| Hosting and address | Cloudflare Pages, pages.dev address | Custom domain costs money |
| Database and functions | Supabase Free | 500 MB, pauses after inactivity, no backups |
| Login | Google sign-in only | Email login can wait |
| Backups and keep-alive | Scheduled GitHub Action, encrypted dump kept privately | Check the restore works |
| Analytics | Cloudflare Web Analytics | Basic numbers |
| Coding tool | Antigravity free tier | Usage limits; check current terms |

### 4-week roadmap

| Week | Dates | Deliverable |
| --- | --- | --- |
| 1 | 14–20 Dec | Talk to 10 students, schema, Google login, 10 generators |
| 2 | 21–27 Dec | Practice and mock engine, 20 more generators, 100 written questions |
| 3 | 28 Dec–3 Jan | Mistake DNA, revenge queue, skip trainer, replay |
| 4 | 4–10 Jan | Coming-soon votes, PWA, 100 more written questions, 20-student beta |

### Antigravity prompts

Add to `AGENTS.md`:

```
Follow section 19 of docs/PLAN.md over any earlier section.
Zero paid services. No AI APIs, code runner or payments.
```

```
Week 1: Per PLAN.md sections 19 and 10, set up React+TS+Vite+Tailwind, Supabase schema with RLS, Google login, and 10 quant generators with unit tests. Plan first.
```

```
Week 2: Build topic practice and a timed aptitude mock with server scoring, sectional cutoffs, offline answer recovery, and 20 more generators. Plan first.
```

```
Week 3: Build mistake tagging, the 1/3/7-day review queue, the skip-or-solve trainer and the marks-lost replay. Plan first.
```

```
Week 4: Add locked coming-soon round cards with one vote per user, PWA install and update prompt, backup GitHub Action, then audit security. Plan first.
```
