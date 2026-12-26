# Human Steps — Task 3a-fix3 Review Gate & Gate G1 Handoff

No Supabase migrations, Edge Function deployments, secret updates, or Git commits were run by the agent. Complete Step 1 to clear the **Task 3a-fix3** review gate, then complete Step 2 (**Gate G1**) and Step 3 (**Task 2c** browser checks) before moving on to Task 3b.

## Step 1 — Review Task 3a-fix3 Audit & Fresh Samples

1. Open [task3a-samples.md](../samples/task3a-samples.md) and review:
   - **Section 1 (Option Audit Table)**: Confirms all mismatched options (`speed-time-distance` easy `÷2`/`÷3`/`÷6`, `time-and-work` medium `60 days`/`24 days`, `time-and-work` hard `40 hr`/`30 hr`/`50 hr`, `ratio-and-proportion` medium `8:11`, `simple-interest` hard `60 years` removal and `2x/4x` distinctness, synthetic `averages` easy `avg4 + 4*t` removal) were corrected.
   - **Section 2 (300-run Tag Distribution)**: Confirms every topic exercises `wrong_formula`, `calculation_slip`, `misread`, and `trap` truthfully without forcing synthetic slips.
   - **Section 3 (All 30 Samples)**: Inspect the stems, options, audited tags, `slipKind` labels (`digit_swap`, `dropped_carry`, `place_value`, `wrong_last_step`), and honest weak-distractor notes.
2. Confirm in chat if the sample questions and tags look good (or list any specific option/rationale adjustments you want before applying anything remotely).

## Step 2 — Gate G1 (Run Manually on Windows When Ready)

Follow the detailed environment-variable checklist and instructions in [DEPLOY-NOTES-task3a.md](../DEPLOY-NOTES-task3a.md). Summary commands from `d:\interview\aptitude-app`:

1. **Apply migration & seed topics/generators** (or run the SQL file in Supabase Dashboard SQL Editor):
   ```powershell
   npx.cmd supabase db push
   ```
2. **Run RLS security test (`rls_task3a.test.sql`) in the Supabase SQL Editor** (wraps in `BEGIN ... ROLLBACK` and throws on failure):
   - Paste and execute the contents of `supabase/tests/rls_task3a.test.sql`. Confirm zero exceptions.
3. **Verify Edge Function secrets & deploy `generate-question`**:
   - Ensure built-in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are present; if using `SUPABASE_PUBLISHABLE_KEY` / `ALLOWED_ORIGIN`, confirm they are set per `DEPLOY-NOTES-task3a.md`.
   ```powershell
   npx.cmd supabase functions deploy generate-question
   ```
4. **Live smoke-test `generate-question`**:
   - Verify unauthenticated request returns `401`.
   - Verify invalid `topicSlug` or `difficulty` returns `400` without leaking internals.
   - Verify authenticated `POST` returns only the 7 whitelisted keys (`questionId`, `versionId`, `topicSlug`, `difficulty`, `seconds`, `stem`, `options` with `{ id, text }` only — never `correct_option_id`, `mistake_tags`, or `explanation`).
   - Repeat a same-seed request and confirm the returned option ordering matches the stored question, and confirm >20 requests/min hits HTTP `429`.

## Step 3 — Pending Task 2c Browser Checks

Confirm in a real browser (agent did not run browser rendering or live OAuth):

1. Open `npm.cmd --prefix d:\interview\aptitude-app run dev` (or preview build) in light mode at **`1440px`**, **`1280px`**, **`768px`**, and **`375px`**.
2. Verify typography, spacing, zero horizontal overflow, and full **keyboard navigation** (`Tab` focus rings, Enter/Space activation, `aria-disabled` controls).
3. Test live **Google OAuth sign-in** against `public/_headers` CSP rules and confirm landing on `/dashboard`.

---

When Steps 1–3 pass (or if you want any option tuned first), reply to confirm and mark **Task 3a-fix3**, **Gate G1**, and **Task 2c** before starting **Task 3b**.
