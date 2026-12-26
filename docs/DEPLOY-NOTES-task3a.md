# Task 3a Deploy Notes (`generate-question` Edge Function & Migration)

These notes list the exact environment variables, secrets, and Windows PowerShell commands (`npm.cmd` / `npx.cmd`) needed to apply Task 3a to your Supabase project. Nothing in this task was pushed, linked, or deployed automatically.

> Note: PowerShell execution policy on this machine blocks `npm.ps1` and `npx.ps1`. Use `npm.cmd` and `npx.cmd` as shown below.

## 1. Environment Variables and Secrets

Supabase reserves the `SUPABASE_` prefix for platform-injected variables. You **cannot** create custom secrets starting with `SUPABASE_`.

| Name | Source | Required? | Purpose in `generate-question/index.ts` |
| --- | --- | --- | --- |
| `SUPABASE_URL` | Built in (Supabase auto-injects) | Yes | Project API URL for Auth verification and RPC calls |
| `SUPABASE_PUBLISHABLE_KEY` | Built in on projects migrated to new API keys | Fallback used | Used with `auth.getUser(token)` to verify caller JWT |
| `SUPABASE_ANON_KEY` | Built in on legacy-key projects | Fallback used | Automatically used if `SUPABASE_PUBLISHABLE_KEY` is absent |
| `SUPABASE_SERVICE_ROLE_KEY` | Built in (Supabase auto-injects) | Fallback used | Server-only key for `check_and_record_generation_rate` and `insert_generated_question` RPCs |
| `SUPABASE_SECRET_KEY` | Built in on projects migrated to new API keys | Fallback used | Automatically used if `SUPABASE_SERVICE_ROLE_KEY` is absent |
| `ALLOWED_ORIGIN` | **Custom secret (you set it)** | Optional (recommended for prod) | Comma-separated production browser origins allowed by CORS (e.g. `https://your-app.pages.dev`). `http://localhost:5173` is already allowed by default. Do not use `*`. |

### Clear answer on `SUPABASE_PUBLISHABLE_KEY`

You do **not** need to set `SUPABASE_PUBLISHABLE_KEY` yourself (and Supabase will reject any `secrets set SUPABASE_...` command because the `SUPABASE_` prefix is reserved).

- If your Supabase project uses the newer API keys (`sb_publishable_...` / `sb_secret_...`), Supabase injects `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` automatically.
- If your project still injects legacy `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`, our handler falls back to those automatically:
  - `Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY')`
  - `Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY')`
- Never put `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY` in frontend code, `.env.local`, Git, or tests.

## 2. Step-by-Step Windows Deployment Commands

Run from PowerShell inside `d:\interview\aptitude-app`:

```powershell
cd d:\interview\aptitude-app
```

### Step 1: Log in and link your Supabase project

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref <YOUR_PROJECT_REF>
```

Replace `<YOUR_PROJECT_REF>` with the 20-character project ref from **Supabase Dashboard → Project Settings → General**.

### Step 2: Preview and apply the Task 3a database migration

> Before pushing, double-check that `20261213000100_task2_foundation.sql` and `20261213000200_backfill_profiles.sql` are already applied (remember Task 2 was previously applied manually in the SQL Editor, so check `db push --dry-run` carefully — if Supabase tries to re-apply Task 2/2b, run `20261219000100_task3a_generators.sql` directly in the SQL Editor instead, or repair migration history first).

```powershell
npx.cmd supabase db push --dry-run
npx.cmd supabase db push
```

Migration added in Task 3a:
- `supabase/migrations/20261219000100_task3a_generators.sql`

### Step 3: Run the RLS and RPC verification SQL script

Open **Supabase Dashboard → SQL Editor**, paste the entire contents of `supabase/tests/rls_task3a.test.sql`, and click **Run**.

- It is wrapped in `BEGIN; ... ROLLBACK;`, so no test rows persist.
- Any failure triggers `RAISE EXCEPTION`.
- Confirm all `PASS` notices succeed without error.

### Step 4: Configure production CORS secret

Skip this step if you are only testing locally against `http://localhost:5173`.

```powershell
npx.cmd supabase secrets set ALLOWED_ORIGIN=https://<YOUR_APP>.pages.dev
```

To allow multiple origins (for example, production + custom domain), separate them with commas and no spaces:

```powershell
npx.cmd supabase secrets set ALLOWED_ORIGIN=https://<YOUR_APP>.pages.dev,https://<YOUR_DOMAIN>
```

### Step 5: Deploy the `generate-question` Edge Function

```powershell
npx.cmd supabase functions deploy generate-question
```

### Step 6: Verify after deploying

1. Unauthenticated request should return `401` (with `{"error":"Authentication required."}` or gateway 401 if `verify_jwt` is enabled):
   ```powershell
   curl.exe -i -X POST "https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/generate-question" -H "Content-Type: application/json" -d "{\"topicSlug\":\"percentages\",\"difficulty\":\"easy\"}"
   ```
2. Authenticated `POST` with a real student `Authorization: Bearer <USER_JWT>` and `Origin: http://localhost:5173` should return `200` containing **exact** keys:
   `questionId`, `versionId`, `topicSlug`, `difficulty`, `seconds`, `stem`, `options` (each option only `id` and `text`).
3. Confirm `correct`, `explanation`, `mistake_tags`, `seed`, and `hash` do **not** appear anywhere in the response.
4. Optional check: if your project uses newer ES256 signing keys and the default Edge Function gateway rejects a valid user JWT before reaching our code, you can test deploying with `--no-verify-jwt` only because `index.ts` always verifies the token via `userClient.auth.getUser(token)`. Do not pass `--no-verify-jwt` unless needed.

## 3. Rollback / Safety Notes

- Existing migrations (`20261213000100_task2_foundation.sql`, `20261213000200_backfill_profiles.sql`) were not modified.
- `src/`, `src/config/brand.ts`, and `src/pages/PracticePage.tsx` were not modified.
- Check **Supabase Dashboard → Edge Functions → Secrets** to verify `ALLOWED_ORIGIN` is listed alongside Supabase's built-in keys.
- To check function logs if you hit a generic `500` error (`{"error":"Unable to generate question."}`), open **Supabase Dashboard → Edge Functions → `generate-question` → Logs**.
