-- Task 3b: Practice sessions, server-side answer grading, mistake events, rate limits, and daily generation caps.
-- Reuses public.touch_updated_at() (defined with set search_path = '' in 20261213000100_task2_foundation.sql).
-- Does NOT modify any existing migration.

-- -----------------------------------------------------------------------------
-- 1. public.practice_sessions
-- -----------------------------------------------------------------------------
create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null default 'practice'
    check (mode in ('practice', 'mock')),
  topic_id uuid null references public.topics (id) on delete set null,
  difficulty text null
    check (difficulty is null or difficulty in ('easy', 'medium', 'hard')),
  question_count integer not null
    check (question_count between 1 and 50),
  started_at timestamptz not null default pg_catalog.clock_timestamp(),
  deadline_at timestamptz null,
  finished_at timestamptz null,
  status text not null default 'active'
    check (status in ('active', 'finished', 'abandoned', 'expired')),
  correct_count integer not null default 0 check (correct_count >= 0),
  wrong_count integer not null default 0 check (wrong_count >= 0),
  skipped_count integer not null default 0 check (skipped_count >= 0),
  unanswered_count integer not null default 0 check (unanswered_count >= 0),
  total_seconds integer not null default 0 check (total_seconds >= 0),
  total_capped_seconds integer not null default 0 check (total_capped_seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enforce at most ONE active practice session per user at the database layer.
create unique index idx_practice_sessions_one_active_practice
  on public.practice_sessions (user_id)
  where status = 'active' and mode = 'practice';

create index idx_practice_sessions_user_status_started
  on public.practice_sessions (user_id, status, started_at desc);

create trigger practice_sessions_touch_updated_at
  before update on public.practice_sessions
  for each row
  execute function public.touch_updated_at();

alter table public.practice_sessions enable row level security;

revoke all on public.practice_sessions from public, anon, authenticated;
grant select (
  id,
  user_id,
  mode,
  topic_id,
  difficulty,
  question_count,
  started_at,
  deadline_at,
  finished_at,
  status
) on public.practice_sessions to authenticated;
grant select, insert, update, delete on public.practice_sessions to service_role;

create policy "practice_sessions_select_own"
  on public.practice_sessions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 2. public.session_items
-- -----------------------------------------------------------------------------
create table public.session_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions (id) on delete cascade,
  position integer not null check (position > 0),
  version_id uuid not null references public.question_versions (id) on delete restrict,
  served_at timestamptz null,
  answered_at timestamptz null,
  selected_option_id text null
    check (selected_option_id is null or selected_option_id in ('a', 'b', 'c', 'd', 'skip')),
  is_correct boolean null,
  seconds_taken integer null check (seconds_taken is null or seconds_taken >= 0),
  capped_seconds integer null check (capped_seconds is null or capped_seconds >= 0),
  mistake_tag text null
    check (
      mistake_tag is null
      or mistake_tag in ('wrong_formula', 'calculation_slip', 'misread', 'trap')
    ),
  status text not null default 'pending'
    check (status in ('pending', 'served', 'answered', 'skipped')),
  unique (session_id, position)
);

create index idx_session_items_session_status_pos
  on public.session_items (session_id, status, position);

alter table public.session_items enable row level security;

-- Answer/timing/tag columns (answered_at, selected_option_id, is_correct, seconds_taken,
-- capped_seconds, mistake_tag) remain strictly revoked from public, anon, and authenticated.
revoke all on public.session_items from public, anon, authenticated;
grant select (
  id,
  session_id,
  position,
  version_id,
  served_at,
  status
) on public.session_items to authenticated;
grant select, insert, update, delete on public.session_items to service_role;

create policy "session_items_select_own"
  on public.session_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.practice_sessions ps
      where ps.id = session_items.session_id
        and ps.user_id = (select auth.uid())
    )
  );

-- -----------------------------------------------------------------------------
-- 3. public.mistake_events
-- -----------------------------------------------------------------------------
create table public.mistake_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null references public.practice_sessions (id) on delete cascade,
  session_item_id uuid not null unique references public.session_items (id) on delete cascade,
  version_id uuid not null references public.question_versions (id) on delete restrict,
  topic_id uuid not null references public.topics (id) on delete restrict,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  mistake_tag text not null
    check (mistake_tag in ('wrong_formula', 'calculation_slip', 'misread', 'trap')),
  selected_option_id text not null check (selected_option_id in ('a', 'b', 'c', 'd')),
  seconds_taken integer not null check (seconds_taken >= 0),
  capped_seconds integer not null check (capped_seconds >= 0),
  created_at timestamptz not null default now()
);

create index idx_mistake_events_user_created
  on public.mistake_events (user_id, created_at desc);

create index idx_mistake_events_session
  on public.mistake_events (session_id);

create index idx_mistake_events_user_topic_tag
  on public.mistake_events (user_id, topic_id, mistake_tag);

alter table public.mistake_events enable row level security;

revoke all on public.mistake_events from public, anon, authenticated;
grant select on public.mistake_events to authenticated;
grant select, insert, update, delete on public.mistake_events to service_role;

-- Mock mistake_events never leak before the parent session reaches status = 'finished'.
create policy "mistake_events_select_own_visible"
  on public.mistake_events
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.practice_sessions ps
      where ps.id = mistake_events.session_id
        and ps.user_id = (select auth.uid())
        and (ps.mode = 'practice' or ps.status = 'finished')
    )
  );

-- -----------------------------------------------------------------------------
-- 4. public.session_rate_limits (strictly server-only)
-- -----------------------------------------------------------------------------
create table public.session_rate_limits (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket text not null
    check (bucket in ('start_session', 'submit_answer', 'next_item', 'finish_session')),
  created_at timestamptz not null default now()
);

create index idx_session_rate_limits_user_bucket_created
  on public.session_rate_limits (user_id, bucket, created_at desc);

create index idx_session_rate_limits_created_at
  on public.session_rate_limits (created_at);

alter table public.session_rate_limits enable row level security;

revoke all on public.session_rate_limits from public, anon, authenticated;
grant select, insert, delete on public.session_rate_limits to service_role;
grant usage, select on sequence public.session_rate_limits_id_seq to service_role;

-- -----------------------------------------------------------------------------
-- 5. public.generation_daily_counts (strictly server-only)
-- -----------------------------------------------------------------------------
create table public.generation_daily_counts (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_date date not null default (pg_catalog.clock_timestamp() at time zone 'utc')::date,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, usage_date)
);

create index idx_generation_daily_counts_usage_date
  on public.generation_daily_counts (usage_date);

alter table public.generation_daily_counts enable row level security;

revoke all on public.generation_daily_counts from public, anon, authenticated;
grant select, insert, update, delete on public.generation_daily_counts to service_role;

-- -----------------------------------------------------------------------------
-- 6. Explicit service_role SELECT grants on existing catalog/question tables
-- -----------------------------------------------------------------------------
grant select on public.topics to service_role;
grant select on public.questions to service_role;
grant select on public.question_versions to service_role;
grant select on public.answer_keys to service_role;

-- -----------------------------------------------------------------------------
-- 7. Server-only RPCs (security invoker, set search_path = '', service_role only)
-- -----------------------------------------------------------------------------

create or replace function public.check_and_record_session_rate(
  p_user_id uuid,
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_recent_count integer;
begin
  if p_user_id is null
    or p_bucket is null
    or p_bucket not in ('start_session', 'submit_answer', 'next_item', 'finish_session')
    or p_limit is null
    or p_limit <= 0
    or p_window_seconds is null
    or p_window_seconds <= 0
  then
    raise exception 'Invalid session rate-limit arguments' using errcode = '22023';
  end if;

  -- Serialize concurrent calls for the same (user, bucket) within this transaction.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text || ':' || p_bucket, 1)
  );

  v_now := pg_catalog.clock_timestamp();

  -- Prune expired rate-limit entries older than 1 hour.
  delete from public.session_rate_limits rl
  where rl.created_at < v_now - interval '1 hour';

  select pg_catalog.count(*)::integer
    into v_recent_count
  from public.session_rate_limits rl
  where rl.user_id = p_user_id
    and rl.bucket = p_bucket
    and rl.created_at >= v_now - pg_catalog.make_interval(secs => p_window_seconds);

  if v_recent_count >= p_limit then
    return false;
  end if;

  insert into public.session_rate_limits (user_id, bucket, created_at)
  values (p_user_id, p_bucket, v_now);

  return true;
end;
$$;

revoke all on function public.check_and_record_session_rate(uuid, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_and_record_session_rate(uuid, text, integer, integer)
  to service_role;

create or replace function public.consume_daily_generation_budget(
  p_user_id uuid,
  p_amount integer,
  p_daily_limit integer default 200
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_today date;
  v_current integer;
begin
  if p_user_id is null
    or p_amount is null
    or p_amount <= 0
    or p_daily_limit is null
    or p_daily_limit <= 0
  then
    raise exception 'Invalid daily generation budget arguments' using errcode = '22023';
  end if;

  -- Serialize concurrent daily-cap checks per user within this transaction.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text || ':daily_gen', 2)
  );

  v_today := (pg_catalog.clock_timestamp() at time zone 'utc')::date;

  -- Prune usage records older than 30 days.
  delete from public.generation_daily_counts gdc
  where gdc.usage_date < v_today - 30;

  select gdc.count
    into v_current
  from public.generation_daily_counts gdc
  where gdc.user_id = p_user_id
    and gdc.usage_date = v_today
  for update;

  if not found then
    v_current := 0;
  end if;

  if v_current + p_amount > p_daily_limit then
    return false;
  end if;

  insert into public.generation_daily_counts (user_id, usage_date, count)
  values (p_user_id, v_today, v_current + p_amount)
  on conflict (user_id, usage_date) do update
    set count = excluded.count;

  return true;
end;
$$;

revoke all on function public.consume_daily_generation_budget(uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_daily_generation_budget(uuid, integer, integer)
  to service_role;

create or replace function public.expire_stale_practice_sessions(
  p_user_id uuid
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_expired_count integer;
begin
  if p_user_id is null then
    raise exception 'Invalid user id' using errcode = '22023';
  end if;

  v_now := pg_catalog.clock_timestamp();

  update public.practice_sessions ps
  set
    status = 'expired',
    finished_at = coalesce(ps.finished_at, v_now)
  where ps.user_id = p_user_id
    and ps.status = 'active'
    and ps.started_at < v_now - interval '24 hours';

  get diagnostics v_expired_count = row_count;
  return v_expired_count;
end;
$$;

revoke all on function public.expire_stale_practice_sessions(uuid)
  from public, anon, authenticated;
grant execute on function public.expire_stale_practice_sessions(uuid)
  to service_role;

create or replace function public.create_practice_session(
  p_user_id uuid,
  p_topic_slug text,
  p_difficulty text,
  p_version_ids uuid[]
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_topic_id uuid;
  v_topic_slug text;
  v_total integer;
  v_missing_count integer;
  v_now timestamptz;
  v_session_id uuid;
  v_current_item jsonb;
begin
  if p_user_id is null then
    raise exception 'Invalid user id' using errcode = '22023';
  end if;

  if p_difficulty is null or p_difficulty not in ('easy', 'medium', 'hard') then
    raise exception 'Invalid difficulty' using errcode = '22023';
  end if;

  if p_version_ids is null
    or pg_catalog.array_ndims(p_version_ids) <> 1
    or pg_catalog.cardinality(p_version_ids) < 1
    or pg_catalog.cardinality(p_version_ids) > 50
  then
    raise exception 'Expected between 1 and 50 question version ids' using errcode = '22023';
  end if;

  if exists (
    select 1
    from pg_catalog.unnest(p_version_ids) as u(vid)
    where u.vid is null
  ) then
    raise exception 'Question version id cannot be null' using errcode = '22023';
  end if;

  select t.id, t.slug
    into v_topic_id, v_topic_slug
  from public.topics t
  where t.slug = p_topic_slug;

  if v_topic_id is null then
    raise exception 'Unknown topic' using errcode = '22023';
  end if;

  -- Confirm every requested version exists and belongs to a published question.
  select pg_catalog.count(*)::integer
    into v_missing_count
  from pg_catalog.unnest(p_version_ids) as u(vid)
  left join public.question_versions qv on qv.id = u.vid
  left join public.questions q on q.id = qv.question_id
    and q.status = 'published'
    and q.current_version_id = qv.id
  where qv.id is null or q.id is null;

  if v_missing_count > 0 then
    raise exception 'One or more question versions are invalid or unpublished' using errcode = '22023';
  end if;

  -- Serialize session creation per user to avoid racing the partial unique index.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text || ':create_session', 3)
  );

  perform public.expire_stale_practice_sessions(p_user_id);

  v_now := pg_catalog.clock_timestamp();

  -- Starting a new practice session abandons any existing active practice session.
  update public.practice_sessions ps
  set
    status = 'abandoned',
    finished_at = coalesce(ps.finished_at, v_now)
  where ps.user_id = p_user_id
    and ps.mode = 'practice'
    and ps.status = 'active';

  v_total := pg_catalog.cardinality(p_version_ids);

  insert into public.practice_sessions (
    user_id,
    mode,
    topic_id,
    difficulty,
    question_count,
    started_at,
    deadline_at,
    status
  ) values (
    p_user_id,
    'practice',
    v_topic_id,
    p_difficulty,
    v_total,
    v_now,
    null,
    'active'
  )
  returning id into v_session_id;

  insert into public.session_items (
    session_id,
    position,
    version_id,
    served_at,
    status
  )
  select
    v_session_id,
    u.ord::integer,
    u.vid,
    case when u.ord = 1 then v_now else null end,
    case when u.ord = 1 then 'served' else 'pending' end
  from pg_catalog.unnest(p_version_ids) with ordinality as u(vid, ord);

  select pg_catalog.jsonb_build_object(
    'itemId', si.id,
    'position', si.position,
    'versionId', si.version_id,
    'topicSlug', t.slug,
    'difficulty', qv.difficulty,
    'seconds', qv.seconds,
    'stem', qv.body,
    'options', qv.options,
    'servedAt', si.served_at
  )
    into v_current_item
  from public.session_items si
  join public.question_versions qv on qv.id = si.version_id
  join public.questions q on q.id = qv.question_id
  join public.topics t on t.id = q.topic_id
  where si.session_id = v_session_id
    and si.position = 1;

  return pg_catalog.jsonb_build_object(
    'sessionId', v_session_id,
    'mode', 'practice',
    'topicSlug', v_topic_slug,
    'difficulty', p_difficulty,
    'totalQuestions', v_total,
    'startedAt', v_now,
    'deadlineAt', null,
    'currentItem', v_current_item
  );
end;
$$;

revoke all on function public.create_practice_session(uuid, text, text, uuid[])
  from public, anon, authenticated;
grant execute on function public.create_practice_session(uuid, text, text, uuid[])
  to service_role;

create or replace function public.serve_next_session_item(
  p_user_id uuid,
  p_session_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session public.practice_sessions%rowtype;
  v_item public.session_items%rowtype;
  v_now timestamptz;
  v_item_payload jsonb;
begin
  if p_user_id is null or p_session_id is null then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;

  select ps.*
    into v_session
  from public.practice_sessions ps
  where ps.id = p_session_id
  for update;

  if not found or v_session.user_id <> p_user_id then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;

  v_now := pg_catalog.clock_timestamp();

  if v_session.status = 'expired' then
    raise exception 'SESSION_EXPIRED' using errcode = 'P0001';
  end if;

  if v_session.status = 'active' and v_session.started_at < v_now - interval '24 hours' then
    update public.practice_sessions ps
    set
      status = 'expired',
      finished_at = coalesce(ps.finished_at, v_now)
    where ps.id = p_session_id;

    raise exception 'SESSION_EXPIRED' using errcode = 'P0001';
  end if;

  if v_session.status <> 'active' then
    raise exception 'SESSION_NOT_ACTIVE' using errcode = 'P0001';
  end if;

  -- If an item is already served, return it idempotently WITHOUT changing served_at.
  select si.*
    into v_item
  from public.session_items si
  where si.session_id = p_session_id
    and si.status = 'served'
  order by si.position asc
  limit 1
  for update;

  if not found then
    select si.*
      into v_item
    from public.session_items si
    where si.session_id = p_session_id
      and si.status = 'pending'
    order by si.position asc
    limit 1
    for update;

    if not found then
      return pg_catalog.jsonb_build_object(
        'item', null,
        'allComplete', true
      );
    end if;

    update public.session_items si
    set
      status = 'served',
      served_at = v_now
    where si.id = v_item.id
    returning * into v_item;
  end if;

  select pg_catalog.jsonb_build_object(
    'itemId', si.id,
    'position', si.position,
    'versionId', si.version_id,
    'topicSlug', t.slug,
    'difficulty', qv.difficulty,
    'seconds', qv.seconds,
    'stem', qv.body,
    'options', qv.options,
    'servedAt', si.served_at
  )
    into v_item_payload
  from public.session_items si
  join public.question_versions qv on qv.id = si.version_id
  join public.questions q on q.id = qv.question_id
  join public.topics t on t.id = q.topic_id
  where si.id = v_item.id;

  return pg_catalog.jsonb_build_object(
    'item', v_item_payload,
    'allComplete', false
  );
end;
$$;

revoke all on function public.serve_next_session_item(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.serve_next_session_item(uuid, uuid)
  to service_role;

create or replace function public.submit_session_answer(
  p_user_id uuid,
  p_session_id uuid,
  p_item_id uuid,
  p_selected_option_id text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session public.practice_sessions%rowtype;
  v_item public.session_items%rowtype;
  v_next_item_id uuid;
  v_seconds integer;
  v_difficulty text;
  v_topic_id uuid;
  v_correct_option_id text;
  v_explanation text;
  v_mistake_tags jsonb;
  v_now timestamptz;
  v_raw integer;
  v_capped integer;
  v_is_correct boolean;
  v_mistake_tag text;
  v_status text;
  v_has_next boolean;
begin
  if p_selected_option_id is null
    or p_selected_option_id not in ('a', 'b', 'c', 'd', 'skip')
  then
    raise exception 'Invalid selected option' using errcode = '22023';
  end if;

  if p_user_id is null or p_session_id is null then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;

  select ps.*
    into v_session
  from public.practice_sessions ps
  where ps.id = p_session_id
  for update;

  if not found or v_session.user_id <> p_user_id then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;

  if p_item_id is null then
    raise exception 'ITEM_NOT_FOUND' using errcode = 'P0002';
  end if;

  select si.*
    into v_item
  from public.session_items si
  where si.id = p_item_id
    and si.session_id = p_session_id
  for update;

  if not found then
    raise exception 'ITEM_NOT_FOUND' using errcode = 'P0002';
  end if;

  v_now := pg_catalog.clock_timestamp();

  if v_session.status = 'expired' then
    raise exception 'SESSION_EXPIRED' using errcode = 'P0001';
  end if;

  if v_session.status = 'active' and v_session.started_at < v_now - interval '24 hours' then
    update public.practice_sessions ps
    set
      status = 'expired',
      finished_at = coalesce(ps.finished_at, v_now)
    where ps.id = p_session_id;

    raise exception 'SESSION_EXPIRED' using errcode = 'P0001';
  end if;

  if v_session.status <> 'active' then
    raise exception 'SESSION_NOT_ACTIVE' using errcode = 'P0001';
  end if;

  if v_session.deadline_at is not null and v_now > v_session.deadline_at then
    raise exception 'SESSION_DEADLINE_PASSED' using errcode = 'P0001';
  end if;

  -- Idempotent replay vs double-answer conflict.
  if v_item.status in ('answered', 'skipped') then
    if v_item.selected_option_id = p_selected_option_id then
      v_has_next := exists (
        select 1
        from public.session_items si
        where si.session_id = p_session_id
          and si.id <> v_item.id
          and si.status in ('pending', 'served')
      );

      if v_session.mode = 'mock' then
        return pg_catalog.jsonb_build_object(
          'itemId', v_item.id,
          'status', v_item.status,
          'accepted', true,
          'hasNextItem', v_has_next,
          'replayed', true
        );
      end if;

      select
        ak.correct ->> 'option_id',
        coalesce(ak.explanation, '')
        into v_correct_option_id, v_explanation
      from public.answer_keys ak
      where ak.version_id = v_item.version_id;

      return pg_catalog.jsonb_build_object(
        'itemId', v_item.id,
        'status', v_item.status,
        'selectedOptionId', v_item.selected_option_id,
        'isCorrect', v_item.is_correct,
        'correctOptionId', v_correct_option_id,
        'explanation', coalesce(v_explanation, ''),
        'mistakeTag', v_item.mistake_tag,
        'secondsTaken', v_item.seconds_taken,
        'cappedSeconds', v_item.capped_seconds,
        'hasNextItem', v_has_next,
        'replayed', true
      );
    end if;

    raise exception 'ANSWER_ALREADY_SUBMITTED' using errcode = 'P0001';
  end if;

  if v_item.status <> 'served' or v_item.served_at is null then
    raise exception 'ITEM_NOT_SERVED' using errcode = 'P0001';
  end if;

  select
    qv.seconds,
    qv.difficulty,
    q.topic_id,
    ak.correct ->> 'option_id',
    coalesce(ak.explanation, ''),
    coalesce(ak.mistake_tags, '{}'::jsonb)
    into
      v_seconds,
      v_difficulty,
      v_topic_id,
      v_correct_option_id,
      v_explanation,
      v_mistake_tags
  from public.question_versions qv
  join public.questions q on q.id = qv.question_id
  join public.answer_keys ak on ak.version_id = qv.id
  where qv.id = v_item.version_id;

  if not found or v_correct_option_id is null then
    raise exception 'Answer key missing for question version' using errcode = 'P0001';
  end if;

  v_raw := greatest(0, floor(extract(epoch from (v_now - v_item.served_at)))::integer);
  v_capped := least(v_raw, v_seconds * 5);

  if p_selected_option_id = 'skip' then
    v_status := 'skipped';
    v_is_correct := null;
    v_mistake_tag := null;

    update public.session_items si
    set
      status = 'skipped',
      selected_option_id = 'skip',
      answered_at = v_now,
      is_correct = null,
      seconds_taken = v_raw,
      capped_seconds = v_capped,
      mistake_tag = null
    where si.id = v_item.id;
  else
    v_status := 'answered';
    v_is_correct := (p_selected_option_id = v_correct_option_id);

    if v_is_correct then
      v_mistake_tag := null;
    else
      v_mistake_tag := v_mistake_tags ->> p_selected_option_id;
      if v_mistake_tag is null
        or v_mistake_tag not in ('wrong_formula', 'calculation_slip', 'misread', 'trap')
      then
        raise exception 'Invalid mistake tag for selected option' using errcode = 'P0001';
      end if;

      insert into public.mistake_events (
        user_id,
        session_id,
        session_item_id,
        version_id,
        topic_id,
        difficulty,
        mistake_tag,
        selected_option_id,
        seconds_taken,
        capped_seconds
      ) values (
        p_user_id,
        p_session_id,
        v_item.id,
        v_item.version_id,
        v_topic_id,
        v_difficulty,
        v_mistake_tag,
        p_selected_option_id,
        v_raw,
        v_capped
      )
      on conflict (session_item_id) do nothing;
    end if;

    update public.session_items si
    set
      status = 'answered',
      selected_option_id = p_selected_option_id,
      answered_at = v_now,
      is_correct = v_is_correct,
      seconds_taken = v_raw,
      capped_seconds = v_capped,
      mistake_tag = v_mistake_tag
    where si.id = v_item.id;
  end if;

  -- In practice mode, do NOT stamp served_at on the next item (next-item RPC owns that).
  -- In mock mode, stamp the next lowest-position pending item with v_now.
  if v_session.mode = 'mock' then
    select si.id
      into v_next_item_id
    from public.session_items si
    where si.session_id = p_session_id
      and si.status = 'pending'
    order by si.position asc
    limit 1
    for update;

    if found then
      update public.session_items si
      set
        status = 'served',
        served_at = v_now
      where si.id = v_next_item_id;
    end if;
  end if;

  v_has_next := exists (
    select 1
    from public.session_items si
    where si.session_id = p_session_id
      and si.id <> v_item.id
      and si.status in ('pending', 'served')
  );

  if v_session.mode = 'mock' then
    return pg_catalog.jsonb_build_object(
      'itemId', v_item.id,
      'status', v_status,
      'accepted', true,
      'hasNextItem', v_has_next,
      'replayed', false
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'itemId', v_item.id,
    'status', v_status,
    'selectedOptionId', p_selected_option_id,
    'isCorrect', v_is_correct,
    'correctOptionId', v_correct_option_id,
    'explanation', coalesce(v_explanation, ''),
    'mistakeTag', v_mistake_tag,
    'secondsTaken', v_raw,
    'cappedSeconds', v_capped,
    'hasNextItem', v_has_next,
    'replayed', false
  );
end;
$$;

revoke all on function public.submit_session_answer(uuid, uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.submit_session_answer(uuid, uuid, uuid, text)
  to service_role;

create or replace function public.finish_practice_session(
  p_user_id uuid,
  p_session_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session public.practice_sessions%rowtype;
  v_topic_slug text;
  v_correct_count integer;
  v_wrong_count integer;
  v_skipped_count integer;
  v_unanswered_count integer;
  v_total_seconds integer;
  v_total_capped_seconds integer;
  v_answered_count integer;
  v_score_pct numeric;
  v_mistake_breakdown jsonb;
  v_items jsonb;
begin
  if p_user_id is null or p_session_id is null then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;

  select ps.*
    into v_session
  from public.practice_sessions ps
  where ps.id = p_session_id
  for update;

  if not found or v_session.user_id <> p_user_id then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_session.status = 'abandoned' then
    raise exception 'SESSION_NOT_ACTIVE' using errcode = 'P0001';
  end if;

  if v_session.status in ('active', 'expired') then
    select
      pg_catalog.count(*) filter (where si.status = 'answered' and si.is_correct is true)::integer,
      pg_catalog.count(*) filter (where si.status = 'answered' and si.is_correct is false)::integer,
      pg_catalog.count(*) filter (where si.status = 'skipped')::integer,
      pg_catalog.count(*) filter (where si.status in ('pending', 'served'))::integer,
      coalesce(sum(si.seconds_taken) filter (where si.status in ('answered', 'skipped')), 0)::integer,
      coalesce(sum(si.capped_seconds) filter (where si.status in ('answered', 'skipped')), 0)::integer
      into
        v_correct_count,
        v_wrong_count,
        v_skipped_count,
        v_unanswered_count,
        v_total_seconds,
        v_total_capped_seconds
    from public.session_items si
    where si.session_id = p_session_id;

    update public.practice_sessions ps
    set
      status = 'finished',
      finished_at = coalesce(ps.finished_at, pg_catalog.clock_timestamp()),
      correct_count = v_correct_count,
      wrong_count = v_wrong_count,
      skipped_count = v_skipped_count,
      unanswered_count = v_unanswered_count,
      total_seconds = v_total_seconds,
      total_capped_seconds = v_total_capped_seconds
    where ps.id = p_session_id
    returning * into v_session;
  end if;

  select t.slug
    into v_topic_slug
  from public.topics t
  where t.id = v_session.topic_id;

  v_answered_count := v_session.correct_count + v_session.wrong_count;
  if v_session.question_count > 0 then
    v_score_pct := round((v_session.correct_count::numeric * 100.0) / v_session.question_count::numeric, 1);
  else
    v_score_pct := 0;
  end if;

  select pg_catalog.jsonb_build_object(
    'wrong_formula', pg_catalog.count(*) filter (where si.mistake_tag = 'wrong_formula')::integer,
    'calculation_slip', pg_catalog.count(*) filter (where si.mistake_tag = 'calculation_slip')::integer,
    'misread', pg_catalog.count(*) filter (where si.mistake_tag = 'misread')::integer,
    'trap', pg_catalog.count(*) filter (where si.mistake_tag = 'trap')::integer
  )
    into v_mistake_breakdown
  from public.session_items si
  where si.session_id = p_session_id;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'itemId', si.id,
        'position', si.position,
        'versionId', si.version_id,
        'stem', qv.body,
        'options', qv.options,
        'difficulty', qv.difficulty,
        'defaultSeconds', qv.seconds,
        'status', si.status,
        'selectedOptionId', si.selected_option_id,
        'isCorrect', si.is_correct,
        'correctOptionId', case
          when si.status in ('answered', 'skipped') then ak.correct ->> 'option_id'
          else null
        end,
        'explanation', case
          when si.status in ('answered', 'skipped') then coalesce(ak.explanation, '')
          else null
        end,
        'mistakeTag', si.mistake_tag,
        'secondsTaken', si.seconds_taken,
        'cappedSeconds', si.capped_seconds
      )
      order by si.position asc
    ),
    '[]'::jsonb
  )
    into v_items
  from public.session_items si
  join public.question_versions qv on qv.id = si.version_id
  left join public.answer_keys ak on ak.version_id = si.version_id
  where si.session_id = p_session_id;

  return pg_catalog.jsonb_build_object(
    'sessionId', v_session.id,
    'mode', v_session.mode,
    'topicSlug', v_topic_slug,
    'difficulty', v_session.difficulty,
    'status', v_session.status,
    'startedAt', v_session.started_at,
    'finishedAt', v_session.finished_at,
    'totalQuestions', v_session.question_count,
    'answeredCount', v_answered_count,
    'correctCount', v_session.correct_count,
    'wrongCount', v_session.wrong_count,
    'skippedCount', v_session.skipped_count,
    'unansweredCount', v_session.unanswered_count,
    'scorePct', v_score_pct,
    'totalSeconds', v_session.total_seconds,
    'totalCappedSeconds', v_session.total_capped_seconds,
    'mistakeBreakdown', v_mistake_breakdown,
    'items', v_items
  );
end;
$$;

revoke all on function public.finish_practice_session(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.finish_practice_session(uuid, uuid)
  to service_role;
