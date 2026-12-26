# TASK3A-REQUIREMENTS.md: binding requirements for Task 3a

Save as `docs/TASK3A-REQUIREMENTS.md`. These requirements are in addition to `docs/PLAN.md` (section 19 overrides earlier sections) and `AGENTS.md`. The plan must contain every numbered item below, each marked "included" in the plan, before I approve. Do not write code or migrations before I approve the updated plan.

## Answers to your open questions

1. Task 3a does not touch `src/config/brand.ts` or `PracticePage.tsx`.
2. Authenticated users may `SELECT` active rows of `public.generators` (slug, name, description, default_seconds only). No formulas, seeds or answers in that table, ever.

## A. Security

1. The Edge Function never accepts a seed from the client. The server generates it. Seed input exists only in the pure generator functions, for tests.
2. Rate limit: 20 `generate-question` calls per user per minute. Use a small server-only table: RLS on, all privileges revoked from `public`, `anon` and `authenticated`, explicit grants for `service_role` only, covered in `rls_task3a.test.sql`, with pruning of old rows.
3. Verify the caller with the user's JWT (`auth.getUser`). Use the service-role client only for writes. The service key comes only from built-in function secrets. It must never appear in code, `.env.local`, tests or the repo.
4. CORS: handle `OPTIONS` and allow only `http://localhost:5173` plus a configurable production origin. Cap the request body size. Allow-list `topicSlug`. Enum-check `difficulty`.
5. Return generic error messages to the browser. Log details server-side only.
6. Keep `index.ts` thin. Put request validation and response building in `_shared` so Vitest covers them.
7. Never return `correct`, `explanation`, `mistake_tags` or `seed` from `generate-question`. Grading is Task 3b.
8. Explicit `GRANT`s for `service_role` wherever the RPC or Edge Function needs them. The RPC stays executable by `service_role` only.

## B. Correctness

9. Duplicate hash: when a question already exists, return the **stored** stem and options from the database, not a freshly shuffled copy, so option ids always match the answer key. Add a test.
10. Use integer or fraction arithmetic only, never floats. Format answers consistently with units (₹, %, days, km/h).
11. Add a second-method cross-check test per topic, for example year-by-year loop vs formula for compound interest, `gcd` for HCF and LCM, fractions for time and work.
12. Define easy, medium and hard in one config file: number size, number of steps, and `seconds` per level.
13. Check that `touch_updated_at` exists, otherwise define it with `set search_path = ''`. Check that `topics.slug` is unique before using `on conflict (slug)`.

## C. Review material

14. Write 3 sample questions per topic to `docs/samples/task3a-samples.md`: stem, 4 options, which one is correct, and the mistake tag of each wrong option. Every wrong option must be a mistake a real student would plausibly make. I review this file before the migration is applied.

## D. Process

15. UI-free: do not touch `src/` or any existing migration.
16. Show the full plan again with these 16 items marked, then wait for approval.
17. After approval, work in steps and explain each briefly. At the end run lint, typecheck, tests and build, and list exactly what could not run (Deno, Docker, `db push`, SQL Editor test, function deploy).