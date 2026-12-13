-- Task 2 RLS & Privilege Verification Script
-- Run this in the Supabase Dashboard -> SQL Editor AFTER applying 20261213000100_task2_foundation.sql.
-- Wrapped in BEGIN ... ROLLBACK so zero test data persists after execution.

begin;

do $$
declare
  student_a_id constant uuid := '11111111-1111-4111-8111-111111111111';
  student_b_id constant uuid := '22222222-2222-4222-8222-222222222222';
  test_topic_id uuid;
  published_q_id uuid;
  published_v_id uuid;
  draft_q_id uuid;
  draft_v_id uuid;
  v_count integer;
  v_role text;
  v_plan text;
  v_name text;
begin
  -- 1. Seed two test auth users (simulating first Google sign-in).
  insert into auth.users (
    id,
    aud,
    role,
    email,
    raw_user_meta_data,
    created_at,
    updated_at
  ) values
    (
      student_a_id,
      'authenticated',
      'authenticated',
      'rls-student-a@example.invalid',
      '{"full_name": "Student Alpha"}'::jsonb,
      now(),
      now()
    ),
    (
      student_b_id,
      'authenticated',
      'authenticated',
      'rls-student-b@example.invalid',
      '{"full_name": "Student Beta"}'::jsonb,
      now(),
      now()
    );

  -- Verify trigger created Student A's profile with role='student' and plan='free'.
  select role, plan, name
    into v_role, v_plan, v_name
  from public.profiles
  where id = student_a_id;

  if v_role is distinct from 'student' or v_plan is distinct from 'free' then
    raise exception 'FAIL: Expected default profile role=student, plan=free; got role=%, plan=%', v_role, v_plan;
  end if;
  if v_name is distinct from 'Student Alpha' then
    raise exception 'FAIL: Expected extracted name Student Alpha, got %', v_name;
  end if;
  raise notice 'PASS 1: Auto-profile trigger created student/free profile on first sign-in.';

  -- 2. Seed topic, published question + version + answer_key, and draft question + version + answer_key.
  insert into public.topics (category, slug, name, sort_order)
  values ('quant', 'rls-test-percentages', 'Percentages (RLS Test)', 1)
  returning id into test_topic_id;

  insert into public.questions (topic_id, type, status)
  values (test_topic_id, 'mcq', 'published')
  returning id into published_q_id;

  insert into public.question_versions (
    question_id, version_number, body, options, difficulty, seconds, hash
  ) values (
    published_q_id,
    1,
    'What is 20% of 150?',
    '[{"id":"A","text":"25"},{"id":"B","text":"30"}]'::jsonb,
    'easy',
    45,
    'rls-test-hash-published-v1'
  )
  returning id into published_v_id;

  update public.questions
  set current_version_id = published_v_id
  where id = published_q_id;

  insert into public.answer_keys (version_id, correct, explanation)
  values (published_v_id, '{"option_id":"B"}'::jsonb, '0.20 * 150 = 30');

  insert into public.questions (topic_id, type, status)
  values (test_topic_id, 'mcq', 'draft')
  returning id into draft_q_id;

  insert into public.question_versions (
    question_id, version_number, body, options, difficulty, seconds, hash
  ) values (
    draft_q_id,
    1,
    'Draft unpublished question',
    '[{"id":"A","text":"1"},{"id":"B","text":"2"}]'::jsonb,
    'medium',
    60,
    'rls-test-hash-draft-v1'
  )
  returning id into draft_v_id;

  update public.questions
  set current_version_id = draft_v_id
  where id = draft_q_id;

  insert into public.answer_keys (version_id, correct, explanation)
  values (draft_v_id, '{"option_id":"A"}'::jsonb, 'Draft explanation');

  -- 3. Impersonate Student A as Supabase authenticated role.
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', student_a_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', student_a_id::text, 'role', 'authenticated')::text,
    true
  );

  -- Test A: Student A can read own profile and cannot read Student B's profile.
  select count(*) into v_count from public.profiles;
  if v_count <> 1 then
    raise exception 'FAIL: Student A expected to see exactly 1 profile, saw %', v_count;
  end if;

  select count(*) into v_count from public.profiles where id = student_b_id;
  if v_count <> 0 then
    raise exception 'FAIL: Student A was able to read Student B profile!';
  end if;
  raise notice 'PASS 2: Student A can read only their own profile, not Student B.';

  -- Test B: Student A can update own safe profile fields (name, grad_year, target_role).
  update public.profiles
  set name = 'Student Alpha Edited', grad_year = 2027, target_role = 'Analyst'
  where id = student_a_id;
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'FAIL: Student A could not update their own safe profile fields';
  end if;

  -- Student A cannot update Student B's profile (0 rows affected).
  update public.profiles
  set name = 'Tampered'
  where id = student_b_id;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: Student A updated Student B profile!';
  end if;
  raise notice 'PASS 3: Student A can edit own safe profile fields and cannot edit Student B.';

  -- Test C: Student A CANNOT change their own role or plan.
  begin
    update public.profiles set role = 'admin' where id = student_a_id;
    raise exception 'FAIL: Student A was able to change their own role!';
  exception
    when insufficient_privilege then
      raise notice 'PASS 4a: Student A blocked from changing own role.';
  end;

  begin
    update public.profiles set plan = 'pro' where id = student_a_id;
    raise exception 'FAIL: Student A was able to modify plan column!';
  exception
    when insufficient_privilege then
      raise notice 'PASS 4b: Student A blocked from modifying plan column.';
  end;

  -- Test D: Student A gets NO direct access to answer_keys (SELECT or INSERT).
  begin
    select count(*) into v_count from public.answer_keys;
    raise exception 'FAIL: Student A was able to SELECT from answer_keys (count=%)!', v_count;
  exception
    when insufficient_privilege then
      raise notice 'PASS 5a: Student A blocked from reading answer_keys.';
  end;

  begin
    insert into public.answer_keys (version_id, correct, explanation)
    values (published_v_id, '{"option_id":"A"}'::jsonb, 'Fake');
    raise exception 'FAIL: Student A was able to INSERT into answer_keys!';
  exception
    when insufficient_privilege then
      raise notice 'PASS 5b: Student A blocked from writing answer_keys.';
  end;

  -- Test E: Student A sees published questions/current versions only, never drafts.
  select count(*) into v_count from public.questions where id = draft_q_id;
  if v_count <> 0 then
    raise exception 'FAIL: Student A could see a draft question!';
  end if;

  select count(*) into v_count from public.questions where id = published_q_id;
  if v_count <> 1 then
    raise exception 'FAIL: Student A could not see published question!';
  end if;

  select count(*) into v_count from public.question_versions where id = draft_v_id;
  if v_count <> 0 then
    raise exception 'FAIL: Student A could see a draft question_version!';
  end if;

  select count(*) into v_count from public.question_versions where id = published_v_id;
  if v_count <> 1 then
    raise exception 'FAIL: Student A could not see published current question_version!';
  end if;
  raise notice 'PASS 6: Student A sees only published questions and their current version.';

  reset role;
end
$$;

rollback;
