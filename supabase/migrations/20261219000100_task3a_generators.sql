-- Task 3a: Quant generators (Batch 1 - 10 topics), rate limiting, atomic insert RPC, RLS, and explicit grants.
-- Reuses public.touch_updated_at() (defined with set search_path = '' in 20261213000100_task2_foundation.sql)
-- and relies on unique public.topics(slug) (also defined in 20261213000100_task2_foundation.sql).
-- Does NOT modify any existing migration.

-- -----------------------------------------------------------------------------
-- 1. public.generators (Section 19 metadata catalog; zero formulas/seeds/answers)
-- -----------------------------------------------------------------------------
create table public.generators (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  topic_id uuid not null references public.topics (id) on delete restrict,
  name text not null,
  description text not null default '',
  is_active boolean not null default true,
  default_seconds jsonb not null default '{"easy":45,"medium":60,"hard":90}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_generators_topic_id on public.generators (topic_id);
create index idx_generators_active_slug on public.generators (is_active, slug);

create trigger generators_touch_updated_at
  before update on public.generators
  for each row
  execute function public.touch_updated_at();

alter table public.generators enable row level security;

-- Authenticated students can read only active generator metadata (4 approved columns).
revoke all on public.generators from public, anon, authenticated;
grant select (slug, name, description, default_seconds) on public.generators to authenticated;
grant select, insert, update, delete on public.generators to service_role;

create policy "generators_select_active"
  on public.generators
  for select
  to authenticated
  using (is_active = true);

-- -----------------------------------------------------------------------------
-- 2. Extend public.questions and public.answer_keys (server-only columns)
-- -----------------------------------------------------------------------------
alter table public.questions
  add column if not exists generator_id uuid null
  references public.generators (id) on delete set null;

create index if not exists idx_questions_generator_id
  on public.questions (generator_id);

-- public.answer_keys already has RLS enabled and ALL privileges revoked from public, anon, authenticated.
alter table public.answer_keys
  add column if not exists mistake_tags jsonb not null default '{}'::jsonb,
  add column if not exists generator_seed bigint null;

-- -----------------------------------------------------------------------------
-- 3. public.generation_rate_limits (strictly server-only; 20 calls/user/min)
-- -----------------------------------------------------------------------------
create table public.generation_rate_limits (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index idx_generation_rate_limits_user_created
  on public.generation_rate_limits (user_id, created_at desc);

create index idx_generation_rate_limits_created_at
  on public.generation_rate_limits (created_at);

alter table public.generation_rate_limits enable row level security;

-- Zero client access: revoke all client privileges and define no client RLS policies.
revoke all on public.generation_rate_limits from public, anon, authenticated;
grant select, insert, delete on public.generation_rate_limits to service_role;
grant usage, select on sequence public.generation_rate_limits_id_seq to service_role;

-- -----------------------------------------------------------------------------
-- 4. Explicit service_role grants on existing tables used by generate-question
-- -----------------------------------------------------------------------------
grant select on public.topics to service_role;
grant select, insert, update on public.questions to service_role;
grant select, insert on public.question_versions to service_role;
grant select, insert, update on public.answer_keys to service_role;

-- -----------------------------------------------------------------------------
-- 5. Server-only RPCs (revoked from public, anon, authenticated; service_role only)
-- -----------------------------------------------------------------------------
create or replace function public.check_and_record_generation_rate(
  p_user_id uuid,
  p_limit integer default 20,
  p_window_seconds integer default 60
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_recent_count integer;
begin
  if p_user_id is null or p_limit <= 0 or p_window_seconds <= 0 then
    raise exception 'Invalid rate-limit arguments' using errcode = '22023';
  end if;

  -- Serialize concurrent calls from the same user within this transaction.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text, 0)
  );

  -- Prune expired rate-limit entries older than 1 hour.
  delete from public.generation_rate_limits rl
  where rl.created_at < pg_catalog.now() - interval '1 hour';

  select pg_catalog.count(*)::integer
    into v_recent_count
  from public.generation_rate_limits rl
  where rl.user_id = p_user_id
    and rl.created_at >= pg_catalog.now() - pg_catalog.make_interval(secs => p_window_seconds);

  if v_recent_count >= p_limit then
    return false;
  end if;

  insert into public.generation_rate_limits (user_id)
  values (p_user_id);

  return true;
end;
$$;

revoke all on function public.check_and_record_generation_rate(uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_and_record_generation_rate(uuid, integer, integer)
  to service_role;

create or replace function public.insert_generated_question(
  p_generator_slug text,
  p_body text,
  p_options jsonb,
  p_difficulty text,
  p_seconds integer,
  p_hash text,
  p_correct jsonb,
  p_explanation text,
  p_mistake_tags jsonb,
  p_generator_seed bigint
)
returns table (
  question_id uuid,
  version_id uuid,
  topic_slug text,
  difficulty text,
  seconds integer,
  body text,
  options jsonb,
  was_duplicate boolean
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_generator_id uuid;
  v_topic_id uuid;
  v_topic_slug text;
  v_question_id uuid;
  v_version_id uuid;
begin
  if p_difficulty not in ('easy', 'medium', 'hard') then
    raise exception 'Invalid difficulty' using errcode = '22023';
  end if;

  if p_seconds is null or p_seconds <= 0 then
    raise exception 'Invalid seconds' using errcode = '22023';
  end if;

  if p_options is null
    or pg_catalog.jsonb_typeof(p_options) <> 'array'
    or pg_catalog.jsonb_array_length(p_options) <> 4
  then
    raise exception 'Expected exactly 4 options' using errcode = '22023';
  end if;

  select g.id, g.topic_id, t.slug
    into v_generator_id, v_topic_id, v_topic_slug
  from public.generators g
  join public.topics t on t.id = g.topic_id
  where g.slug = p_generator_slug
    and g.is_active = true;

  if v_generator_id is null then
    raise exception 'Unknown or inactive generator' using errcode = '22023';
  end if;

  -- Check for existing duplicate hash first; always return STORED stem and options.
  select qv.question_id, qv.id, t.slug, qv.difficulty, qv.seconds, qv.body, qv.options
    into question_id, version_id, topic_slug, difficulty, seconds, body, options
  from public.question_versions qv
  join public.questions q on q.id = qv.question_id
  join public.topics t on t.id = q.topic_id
  where qv.hash = p_hash
  limit 1;

  if found then
    was_duplicate := true;
    return next;
    return;
  end if;

  begin
    insert into public.questions (topic_id, generator_id, type, status)
    values (v_topic_id, v_generator_id, 'mcq', 'published')
    returning id into v_question_id;

    insert into public.question_versions (
      question_id,
      version_number,
      body,
      options,
      difficulty,
      seconds,
      hash
    ) values (
      v_question_id,
      1,
      p_body,
      p_options,
      p_difficulty,
      p_seconds,
      p_hash
    )
    returning id into v_version_id;

    update public.questions q
    set current_version_id = v_version_id
    where q.id = v_question_id;

    insert into public.answer_keys (
      version_id,
      correct,
      explanation,
      mistake_tags,
      generator_seed
    ) values (
      v_version_id,
      p_correct,
      coalesce(p_explanation, ''),
      coalesce(p_mistake_tags, '{}'::jsonb),
      p_generator_seed
    );

    question_id := v_question_id;
    version_id := v_version_id;
    topic_slug := v_topic_slug;
    difficulty := p_difficulty;
    seconds := p_seconds;
    body := p_body;
    options := p_options;
    was_duplicate := false;
    return next;
    return;
  exception
    when unique_violation then
      -- Concurrent duplicate insert won the race: return the STORED row verbatim.
      select qv.question_id, qv.id, t.slug, qv.difficulty, qv.seconds, qv.body, qv.options
        into question_id, version_id, topic_slug, difficulty, seconds, body, options
      from public.question_versions qv
      join public.questions q on q.id = qv.question_id
      join public.topics t on t.id = q.topic_id
      where qv.hash = p_hash
      limit 1;

      if not found then
        raise;
      end if;

      was_duplicate := true;
      return next;
      return;
  end;
end;
$$;

revoke all on function public.insert_generated_question(
  text, text, jsonb, text, integer, text, jsonb, text, jsonb, bigint
) from public, anon, authenticated;

grant execute on function public.insert_generated_question(
  text, text, jsonb, text, integer, text, jsonb, text, jsonb, bigint
) to service_role;

-- -----------------------------------------------------------------------------
-- 6. Seed Batch 1 quant topics (10) and generators (10), idempotently
-- -----------------------------------------------------------------------------
insert into public.topics (category, slug, name, sort_order)
values
  ('quant', 'percentages', 'Percentages', 10),
  ('quant', 'profit-and-loss', 'Profit and Loss', 20),
  ('quant', 'discount', 'Discount', 30),
  ('quant', 'simple-interest', 'Simple Interest', 40),
  ('quant', 'compound-interest', 'Compound Interest', 50),
  ('quant', 'ratio-and-proportion', 'Ratio and Proportion', 60),
  ('quant', 'averages', 'Averages', 70),
  ('quant', 'time-and-work', 'Time and Work', 80),
  ('quant', 'speed-time-distance', 'Speed, Time and Distance', 90),
  ('quant', 'hcf-and-lcm', 'HCF and LCM', 100)
on conflict (slug) do update
set
  category = excluded.category,
  name = excluded.name,
  sort_order = excluded.sort_order;

insert into public.generators (slug, topic_id, name, description, is_active, default_seconds)
select
  seed.slug,
  t.id,
  seed.name,
  seed.description,
  true,
  '{"easy":45,"medium":60,"hard":90}'::jsonb
from (
  values
    ('percentages', 'Percentages', 'Direct changes, reverse percentages, and successive shifts.'),
    ('profit-and-loss', 'Profit and Loss', 'Cost price, selling price, and equal-SP gain/loss problems.'),
    ('discount', 'Discount', 'Single discounts, successive discounts, and markup-discount margins.'),
    ('simple-interest', 'Simple Interest', 'Simple interest, total amount, rate/time, and growth multiples.'),
    ('compound-interest', 'Compound Interest', 'Annual and half-yearly compounding plus CI–SI differences.'),
    ('ratio-and-proportion', 'Ratio and Proportion', 'Ratio division, combined ratios, mean proportion, and adjustments.'),
    ('averages', 'Averages', 'Group means, inclusion/replacement, weighted means, and corrections.'),
    ('time-and-work', 'Time and Work', 'Combined rates, partial work, efficiency, and pipes with leaks.'),
    ('speed-time-distance', 'Speed, Time and Distance', 'Unit conversions, equal-distance average speed, trains, and relative speed.'),
    ('hcf-and-lcm', 'HCF and LCM', 'HCF/LCM computation, product identity, intervals, and remainders.')
) as seed (slug, name, description)
join public.topics t on t.slug = seed.slug
on conflict (slug) do update
set
  topic_id = excluded.topic_id,
  name = excluded.name,
  description = excluded.description,
  is_active = excluded.is_active,
  default_seconds = excluded.default_seconds;
