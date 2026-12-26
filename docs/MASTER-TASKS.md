# MASTER-TASKS.md: all remaining tasks for the aptitude app

Save as `docs/MASTER-TASKS.md`. Read it together with `AGENTS.md`, `docs/PLAN.md` (section 19 overrides earlier sections), `docs/DESIGN.md` and `docs/PROGRESS.md`. Where this file and PLAN.md use different table names, follow PLAN.md section 19 names (`generators`, `mistake_events`, `review_queue`, `round_interest`); otherwise propose names in the plan.

## 0. How to work (applies to every task)

1. Find the first task below that is not marked DONE in `docs/PROGRESS.md`. Work on **one task at a time**. Never start the next task in the same step.
2. Show a short plan with every numbered requirement of the task marked "included", and **wait for my approval** before writing code or migrations.
3. After approval: work in small steps and explain each briefly (I am a beginner).
4. At the end: run `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`. Report failures and list exactly what could not run (Deno, Docker, remote Supabase, browser).
5. Update `docs/PROGRESS.md`: task status, what changed, and which HUMAN STEPS are still pending.
6. Write `docs/human-steps/<task-id>.md` with the exact Windows steps I must do myself (use `npm.cmd` / `npx.cmd`). Stop after that.
7. **Never** run `supabase db push`, `supabase link`, `secrets set`, `functions deploy`, `git commit` or `git push`. I do those. Never edit an existing migration; add a new one.
8. Never touch files outside the task's scope.

### Human gates (you stop and wait for me at each)
- Applying a migration (I paste it into the SQL Editor), then running its RLS test file.
- Deploying an Edge Function and setting secrets.
- Reviewing sample questions or written questions (the review gate).
- Browser checks you cannot run, and anything on Cloudflare, Google Cloud or GitHub settings.

### Rules that apply to everything
- Free only: no paid services, AI APIs, code runner or payments. Aptitude only; other rounds stay "Coming soon" cards.
- Security: RLS on every table with explicit grants and an RLS test that `RAISE EXCEPTION`s on failure. Answers, mistake tags, scoring, seeds and timing stay on the server. Only the publishable key in frontend code. No secrets in the repo. Generic errors to the browser, details in server logs. Rate limit every new Edge Function that generates or grades. CORS allow-list only.
- Data honesty: no fake numbers, users, testimonials, company logos, or company cutoffs. Any cutoff shown must be a user-set or clearly labelled illustrative target, never presented as a real company's cutoff unless I provide a sourced value.
- Question quality (all generators): original questions only; exact integer or fraction arithmetic (no floats); correct option position uniform (20 to 30 per slot over 2,000 seeds); at least 25 distinct stems over 500 seeds per topic and difficulty; same decimal places across the four options; per-topic sanity bounds with at least 2 of 3 wrong options passing; a second-method cross-check test per topic; a samples file generated from the real generators.
- Mistake tags must be truthful (rubric in task 3a-fix3). Never mislabel to fill four slots.
- UI: follow `docs/DESIGN.md` (light only, premium, honest empty states). Every screen has loading, empty, error-with-retry, first-use and long-text states. Accessible (AA contrast, keyboard, 44px targets). No new heavy dependencies; route-level lazy loading.
- Tests for every new behaviour. Keep all existing tests green.

---

## STAGE 3: Practice engine

### 3a-fix3: Truthful mistake tags
Rubric: an option's tag must follow from how its value was produced.
- `wrong_formula`: a wrong or incomplete method (wrong conversion factor, adding durations instead of rates, adding ratio terms, wrong base).
- `calculation_slip`: the right method with an arithmetic error only: digit swap, dropped carry, place-value shift, or a wrong last arithmetic step.
- `misread`: answered a different quantity than asked (amount vs interest, smaller vs larger, profit vs selling price, C:A vs A:C, profit vs loss flip, hours since A vs since B).
- `trap`: the classic intuitive shortcut (arithmetic mean for average speed, adding successive percentages, 0% for equal gain and loss, share difference).

Requirements:
1. Audit every option in all 10 topics and give a table (topic, difficulty, option, current tag, correct tag, reason). Known mismatches: speed-time-distance easy (÷2, ÷6, ÷3 are wrong conversion factors); time-and-work hard (40 hr, 30 hr, 50 hr); time-and-work medium (60 days, 24 days); ratio medium (8:11); simple-interest hard (60 years); averages easy (explain the exact formula behind 44, or replace it).
2. Only the shared slip helpers (digit swap, dropped carry, place value, wrong last step) may emit `calculation_slip`; add a test.
3. A question may use the same tag twice when both are truthful. Do not mislabel to force four different tags.
4. Regenerate `docs/samples/task3a-samples.md` with new seeds, including the audit table.

Done when: tests green, samples regenerated, I have reviewed the file (REVIEW GATE).

### GATE G1: Deploy and verify `generate-question` (human only)
Wait until I confirm: the RLS test `rls_task3a.test.sql` passes, the function is deployed, and the checks pass (200 with only whitelisted keys, 429 on the 21st call, 401 without a token). Do not continue to 3b before I say so.

### 3b: Practice sessions and server-side grading
1. **Database (new migration + RLS test):** tables for practice sessions and their items (session owner, mode `practice`/`mock`, topic, start time, optional server deadline, status; each item holds the served question version, served time, answered time, selected option, correct flag, server-computed seconds, tag of the selected wrong option). Also `mistake_events` per PLAN.md section 19. Students may read only their own rows; no client writes at all. Answer-related columns are never readable before the item is answered. Explicit grants, RLS enabled, rate limits, RLS test with `RAISE EXCEPTION`.
2. **Edge Functions (thin `index.ts`, logic in `_shared`, tested with Vitest):**
   - `start-session`: creates the session and serves questions through the existing generator and stored-options rules.
   - `submit-answer`: grades on the server; time taken is measured by the server from the served time; accepts one answer per item (idempotent, second answer rejected); after grading returns the correct option, explanation and the tag of the selected wrong option; in mock mode returns nothing until the session ends.
   - `finish-session`: computes score and summary on the server.
   - Same hardening as `generate-question`: JWT check with `auth.getUser`, service key from built-in secrets only, CORS allow-list, body cap, allow-listed inputs, generic errors, per-user rate limit.
3. **UI (Practice page):** the 10 quant topics become real cards; choose topic and difficulty; question card with a display-only countdown (the server stays authoritative); options as an accessible radio group; feedback panel after answering (correct answer, explanation, Mistake DNA chip with icon and label); session summary; all states; works on a phone.
4. **Tests:** grading rules, idempotency, late and double answers, no answer leakage before submit, RLS test, UI tests for the flow and states.
5. `docs/human-steps/3b.md`: apply migration, run RLS test, deploy three functions, test calls.

### 3c: Timed mock test
1. Mock configuration in one file: sections (quant only for now; logical and verbal added when Stage 4 lands), questions per section, time per section, and a per-section target score. Targets are user-editable defaults labelled "your target", not any company's cutoff.
2. Server-owned timer: the session has a server deadline; answers after the deadline are rejected or flagged; the client timer is display only.
3. A batch endpoint for starting a mock (about 25 questions) with its own rate limit, separate from single-question generation.
4. No feedback during the mock; results and review after it ends. Section scores, time per question, and a review list.
5. UI: mock start screen with rules, in-test screen (question palette, mark for review, timer), submit confirmation, results page with all states.
6. Tests, RLS test, `docs/human-steps/3c.md`.

### 3d-1: Generators batch 2a (10 topics)
Partnership, mixtures and alligation, ages, pipes and cisterns, trains, boats and streams, races and circular tracks, divisibility and remainders, unit digits and patterns, simplification.
Same rules as batch 1 plus 3a-fix3's tag rubric. New migration for generator rows only. Regenerate samples into `docs/samples/task3d1-samples.md`. REVIEW GATE: I review before deployment.

### 3d-2: Generators batch 2b (10 topics)
Surds and indices, linear equation word problems, quadratics, progressions, permutation and combination, probability, mensuration 2D, mensuration 3D, clocks, calendars.
Same rules. Samples into `docs/samples/task3d2-samples.md`. REVIEW GATE.

---

## STAGE 4: Written questions (logical and verbal)

### 4a: Question bank tooling (no question content written by you)
1. A JSON format for written questions: topic, difficulty, stem, four options, the correct option, a truthful mistake tag and a one-line reason for each wrong option, explanation, estimated seconds, `source: "original"`.
2. A validator script (Vitest-testable): exactly one correct option, four distinct options, tags from the rubric, no duplicate stems (reuse the hash), length limits, no URLs or HTML, status must start as `draft`.
3. A converter that turns an approved JSON file into a SQL seed file I paste into the SQL Editor. It must not need the service key. Status flow: draft, reviewed, published. Students can only ever read `published`.
4. A review checklist document for me (answer correct, tags truthful, no copied text, fair distractors).
5. Logical and verbal topic rows via a new migration.
6. You do **not** write the question content. Content comes from files I approve.

### 4b: Content batches (outside Antigravity)
I get drafts in batches from Claude, review them, and import them with the tooling. Antigravity only adds the practice and mock support for logical and verbal sections when batches exist.

---

## STAGE 5: The four features

### 5a: Mistake DNA report
Server function or RPC that summarizes a student's `mistake_events` by tag, topic and difficulty (last 7, 30 days, all time). UI: Dashboard card "Where am I losing marks?" becomes live: tag breakdown with icon, label and colour; top 3 weak topics; one concrete next step per weak topic. Honest empty state below 10 answers.

### 5b: Revenge queue
1. A missed question returns after 1, 3 and 7 days (`review_queue` per PLAN.md).
2. Generated topics return with **new numbers** from the same generator and difficulty; written questions return as the same question.
3. Correct answer advances the stage; a wrong answer resets it. Daily cap (default 20) so the queue never overwhelms.
4. UI: "What's due for revenge?" card shows due count and a start button; a revenge session reuses the practice flow.
5. Server owns the schedule and due dates; the client cannot change them. RLS test.

### 5c: 20-second skip-or-solve trainer
1. The student sees a question for up to 20 seconds and chooses **Solve** or **Skip**.
2. The server decides whether it was worth solving using the question's expected seconds and the student's own history for that topic. No fake benchmarks.
3. Feedback explains the decision (good skip, good solve, should have skipped, should have solved) and shows decision accuracy over time.
4. All timing measured on the server. UI states and tests.

### 5d: Marks-lost replay
1. After a mock, replay where marks were lost per section against the student's **target** score for that section (editable, labelled "your target"). No company cutoffs unless I provide sourced values.
2. Show marks lost per Mistake DNA tag and per topic, and what the score would have been if a given tag had been fixed.
3. Dashboard card "Where did my time go?" shows time spent per question type from server-measured data.
4. All states, tests.

---

## STAGE 6: Launch readiness

### 6a: "Notify me" votes
`round_interest` table: one vote per user per round, RLS (users read and write only their own row through a safe path), enable the Notify me buttons, show "You voted" state, no public vote counts until I decide. RLS test and UI tests.

### 6b: PWA
`vite-plugin-pwa`: manifest, icons, installable, offline shell only. **Never cache authenticated API responses, questions or answers.** Clear update flow ("New version available"). Check it does not break the CSP in `public/_headers`.

### 6c: Backups and keep-alive (free)
1. A scheduled GitHub Action that keeps the free Supabase project from pausing, using only the public URL and publishable key.
2. A backup plan using free tools (for example `supabase db dump`) as a documented manual or scheduled workflow. Any secret is set by me in GitHub settings; you never write it into files. The repo stays private. Document how to restore.

### 6d: Security audit
Checklist report in `docs/SECURITY-AUDIT.md`: every table has RLS and explicit grants; run all RLS test files; review all grants including functions; secret scan of the repo; `npm audit`; CSP review; rate limits on every Edge Function; CORS lists; auth redirect validation; no answer leakage tests; dependency review. Fix findings or list them with severity.

### 6e: Deploy guide and launch
`docs/DEPLOY-GUIDE.md` for Cloudflare Pages: build settings, environment variables (publishable key only), `public/_headers` with the real project reference, Supabase Site URL and redirect URLs, Google OAuth origins, ALLOWED_ORIGIN, post-deploy smoke tests (login, practice, mock, PWA install), and a rollback plan.

### 6f: Privacy and account controls
Real privacy page (what is stored, no third-party trackers), "Delete my account and data" flow done server-side, and a data export. Mention anything that needs legal review for me to check.

---

## Task order

3a-fix3, G1, 3b, 3c, 3d-1, 3d-2, 4a, 4b, 5a, 5b, 5c, 5d, 6a, 6b, 6c, 6d, 6e, 6f.