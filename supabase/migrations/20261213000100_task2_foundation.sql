-- Task 2: Database foundation, RLS, privilege protection, and first-sign-in profile trigger.
-- Scope: profiles, topics, questions, question_versions, answer_keys.

create schema if not exists extensions;

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_trgm') then
    create extension pg_trgm with schema extensions;
  end if;
end
$$;

-- Generic updated_at helper for server-managed tables.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles (1 per auth.users record; auto-created on first sign-in)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  role text not null default 'student'
    check (role in ('student', 'reviewer', 'admin')),
  plan text not null default 'free'
    check (plan in ('free')),
  grad_year integer
    check (grad_year is null or (grad_year between 2000 and 2100)),
  target_role text,
  org_id uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Students can read their own profile and update only safe profile fields.
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, grad_year, target_role) on public.profiles to authenticated;

create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Defense-in-depth trigger blocking role/plan/org_id/id tampering even if grants change.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
      or new.role is distinct from old.role
      or new.plan is distinct from old.plan
      or new.org_id is distinct from old.org_id
      or new.created_at is distinct from old.created_at
    then
      raise exception 'Cannot modify restricted profile columns (role, plan, org_id, id)'
        using errcode = '42501';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_protect_privileged_columns
  before update on public.profiles
  for each row
  execute function public.protect_profile_privileged_columns();

-- Automatically create a student/free profile on first sign-in.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  extracted_name text;
begin
  extracted_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, ''), '@', 1)
  );

  insert into public.profiles (id, name, role, plan)
  values (
    new.id,
    nullif(trim(extracted_name), ''),
    'student',
    'free'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Idempotent backfill if any auth.users rows existed before this migration.
insert into public.profiles (id, name, role, plan)
select
  u.id,
  nullif(
    trim(
      coalesce(
        u.raw_user_meta_data ->> 'full_name',
        u.raw_user_meta_data ->> 'name',
        split_part(coalesce(u.email, ''), '@', 1)
      )
    ),
    ''
  ),
  'student',
  'free'
from auth.users u
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 2. topics (aptitude topic tree)
-- -----------------------------------------------------------------------------
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('quant', 'logical', 'verbal')),
  slug text not null unique,
  name text not null,
  parent_id uuid null references public.topics (id) on delete set null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index idx_topics_category_sort on public.topics (category, sort_order);
create index idx_topics_parent_id on public.topics (parent_id);

alter table public.topics enable row level security;

revoke all on public.topics from public, anon, authenticated;
grant select on public.topics to authenticated;

create policy "topics_select_authenticated"
  on public.topics
  for select
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 3. questions (review workflow & pointer to current published version)
-- -----------------------------------------------------------------------------
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics (id) on delete restrict,
  type text not null default 'mcq' check (type in ('mcq', 'numeric', 'text')),
  status text not null default 'draft'
    check (status in ('draft', 'reviewed', 'published', 'flagged', 'retired')),
  current_version_id uuid null,
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_questions_topic_status on public.questions (topic_id, status);

create trigger questions_touch_updated_at
  before update on public.questions
  for each row
  execute function public.touch_updated_at();

alter table public.questions enable row level security;

revoke all on public.questions from public, anon, authenticated;
grant select on public.questions to authenticated;

create policy "questions_select_published"
  on public.questions
  for select
  to authenticated
  using (status = 'published');

-- -----------------------------------------------------------------------------
-- 4. question_versions (immutable snapshots; students see current published only)
-- -----------------------------------------------------------------------------
create table public.question_versions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  version_number integer not null check (version_number > 0),
  body text not null,
  options jsonb not null default '[]'::jsonb,
  difficulty text not null default 'medium'
    check (difficulty in ('easy', 'medium', 'hard')),
  seconds integer not null default 60 check (seconds > 0),
  hash text not null unique,
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (question_id, version_number)
);

alter table public.questions
  add constraint questions_current_version_id_fkey
  foreign key (current_version_id)
  references public.question_versions (id)
  on delete set null;

create index idx_questions_current_version_id
  on public.questions (current_version_id);
create index idx_question_versions_question_id
  on public.question_versions (question_id);

do $$
declare
  trgm_schema text;
begin
  select n.nspname
    into trgm_schema
  from pg_extension e
  join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pg_trgm';

  if trgm_schema is not null then
    execute format(
      'create index if not exists idx_question_versions_body_trgm on public.question_versions using gin (body %I.gin_trgm_ops)',
      trgm_schema
    );
  end if;
end
$$;

alter table public.question_versions enable row level security;

revoke all on public.question_versions from public, anon, authenticated;
grant select on public.question_versions to authenticated;

create policy "question_versions_select_published_current"
  on public.question_versions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.questions q
      where q.id = question_versions.question_id
        and q.current_version_id = question_versions.id
        and q.status = 'published'
    )
  );

-- -----------------------------------------------------------------------------
-- 5. answer_keys (strictly server-only; zero student/anon access)
-- -----------------------------------------------------------------------------
create table public.answer_keys (
  version_id uuid primary key references public.question_versions (id) on delete cascade,
  correct jsonb not null,
  explanation text not null default '',
  rubric jsonb null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger answer_keys_touch_updated_at
  before update on public.answer_keys
  for each row
  execute function public.touch_updated_at();

alter table public.answer_keys enable row level security;

-- Revoke all client privileges AND omit student/anon policies for defense in depth.
revoke all on public.answer_keys from public, anon, authenticated;
