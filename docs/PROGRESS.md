# Project Progress Tracker

This file tracks implementation progress for `aptitude-app`. Tasks stop at every human review gate and are marked `DONE` only after both automated checks and required human/environment verification complete.

## Completed Automated & Human-Verified Foundations

| Task | Scope | Status | Notes |
| --- | --- | --- | --- |
| Task 1 | Vite + React + TS + Tailwind + shadcn/ui + routing + `.env.local` setup | `DONE` | Routing, Supabase client (`VITE_SUPABASE_PUBLISHABLE_KEY`), `.gitignore` check verified. |
| Task 2 | Database foundation & Google login (`profiles`, `topics`, `questions`, `question_versions`, `answer_keys`, RLS) | `DONE` | Migrations & RLS applied and verified by user in Supabase SQL Editor. |
| Task 2b | Profile backfill migration & safe auth error mapping | `DONE` | `20261213000200_backfill_profiles.sql` + Zod/error-mapping tests verified. |
| Task 2c | Light-only v2 design system (`DESIGN.md`), landing/login/dashboard/practice/rounds/profile screens | `CODE COMPLETE — BROWSER CHECKS PENDING` | Lint, typecheck, Vitest, and Vite build passed. **Pending user browser checks:** viewport rendering (`1440`, `1280`, `768`, `375` px), keyboard navigation/focus order, and live Google OAuth login under `public/_headers` CSP. |
| Task 3a | Quant batch 1 generators (`10` topics), `generate-question` Edge Function, rate limiting, `task3a_generators` SQL | `DONE` (superseded by fixes below) | Pure TypeScript rational arithmetic, duplicate-hash DB reuse, public payload whitelist tests built. |
| Task 3a-fix | Uniform option shuffle, true same-period CI trap, `2x/4x` fix, decimal consistency, domain sanity bounds | `DONE` | Verified across `2,000` seeds/suite (slot distribution `20%–30%`) and sanity rejection tests. |
| Task 3a-fix2 | Variety >= 25 stems / 500 seeds, `(s1+s2)/2` trap on speed medium, clean time-and-work pairs, common-divisor HCF distractors | `DONE` | Variety and pair integrality tests passed across all 10 topics × 3 difficulties. |

## Active & Pending Gates

| Task / Gate | Scope | Status | What Remains |
| --- | --- | --- | --- |
| Task 3a-fix3 | Truthful mistake tags, shared `calculation_slip` helpers only, static source guard, believability bounds, sample audit | `REVIEW GATE` | Code, unit/source/believability tests, and `docs/samples/task3a-samples.md` complete. Awaiting human review (see `docs/human-steps/3a-fix3.md`). |
| Gate G1 | Apply Task 3a migration, run RLS test SQL, set secrets, deploy & smoke-test `generate-question` | `PENDING (human gate)` | **Not run by agent:** `rls_task3a.test.sql` verification in Supabase SQL Editor, Edge Function deploy, and live HTTP checks (including rate limit and 401/400/200 payload checks). |
| Task 3b+ | Answer submission / grading Edge Function & subsequent roadmap tasks | `BLOCKED ON GATE G1` | Starts only after `3a-fix3` approval and `Gate G1` pass confirmation. |
