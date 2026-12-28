# Human Steps — After Task 3a-fix4 (Finish Gate G1 Before Task 3b)

No migrations were added or edited, nothing was deployed, no secrets were touched, and no Git commit was created.

> **Important:** Migration `20261219000100` is **already applied** via the Supabase SQL Editor and `rls_task3a.test.sql` has already passed. Do **not** run `supabase db push`.

## Step 1 — Quick Spot Check of Regenerated Samples

Open [task3a-samples.md](../samples/task3a-samples.md) and confirm:
- **Profit & Loss easy (`seed 8623`, 25% profit on `₹3,600`)**: `₹4,350` is gone, replaced by `₹3,690` with `Place-value shift (factor 0.1× on the profit): used 90 instead of 900 (3600 + 90 = 3690).`
- **All `calculation_slip` rationales**: show exact digits swapped, carry column & dropped value, place-value factor `0.1×`, or exact wrong-last-step formula matching the option value.
- **Template consistency**: every normalized rationale template across all 10 topics maps to one mistake tag (verified by Vitest across `2,000` seeds per topic × 3 difficulties).

## Step 2 — Finish Gate G1 (Deploy & Live Smoke Checks)

Run from `d:\interview\aptitude-app` on Windows (see [DEPLOY-NOTES-task3a.md](../DEPLOY-NOTES-task3a.md) for secret details):

1. **Deploy `generate-question`** (picks up the updated `_shared/quant/` helpers from `3a-fix4` automatically):
   ```powershell
   npx.cmd supabase functions deploy generate-question
   ```
2. **Verify the 4 live HTTP checks** against your deployed Edge Function URL:
   - **401**: request with no `Authorization` header (unauthenticated).
   - **400**: authenticated request with an invalid `topicSlug` or `difficulty` (confirm generic error, no stack/SQL leak).
   - **200**: authenticated request with valid `{ "topicSlug": "percentages", "difficulty": "easy" }` — confirm response contains **only** the 7 whitelisted keys (`questionId`, `versionId`, `topicSlug`, `difficulty`, `seconds`, `stem`, `options` with `{ id, text }` only — never `correct_option_id`, `mistake_tags`, or `explanation`).
   - **429**: send 21 authenticated requests within 60 seconds and confirm the 21st returns HTTP `429`.

## Step 3 — Pending Task 2c Local Browser Checks

1. Start the app locally (`npm.cmd --prefix d:\interview\aptitude-app run dev`).
2. Check light-mode layout, zero horizontal overflow, and readable typography at **`1440px`**, **`1280px`**, **`768px`**, and **`375px`**.
3. Check **keyboard navigation** (`Tab` focus rings, Enter/Space controls, `aria-disabled` items).
4. **CSP note:** `public/_headers` only applies on Cloudflare Pages, so CSP vs Google OAuth testing is scheduled for **Stage 6e** (not local dev).

---

Reply once **Gate G1** live checks (`200`, `400`, `401`, `429`) pass to unblock **Task 3b**.
