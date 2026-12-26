-- Task 3a RLS, Privileges, Rate-Limit, and Duplicate-Hash Verification Script
-- Run in Supabase Dashboard -> SQL Editor AFTER applying 20261219000100_task3a_generators.sql.
-- Wrapped in BEGIN ... ROLLBACK so zero test data persists.

begin;

do $$
declare
  student_a_id constant uuid := '33333333-3333-4333-8333-333333333333';
  v_topic_id uuid;
  v_inactive_gen_id uuid;
  v_count integer;
  v_allowed boolean;
  v_i integer;
  v_row record;
  v_dup record;
  v_dummy jsonb;
  v_rls_enabled boolean;
begin
  -- 1. Confirm RLS is enabled on generators, generation_rate_limits, and answer_keys.
  for v_row in
    select c.relname, c.relrowsecurity
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in ('generators', 'generation_rate_limits', 'answer_keys')
  loop
    v_rls_enabled := v_row.relrowsecurity;
    if not v_rls_enabled then
      raise exception 'FAIL: RLS is NOT enabled on public.%', v_row.relname;
    end if;
  end loop;
  raise notice 'PASS 1: RLS enabled on generators, generation_rate_limits, and answer_keys.';

  -- 2. Seed test auth user + inactive generator row as postgres.
  insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (
    student_a_id,
    'authenticated',
    'authenticated',
    'rls-task3a-student@example.invalid',
    '{"full_name": "Task3A Tester"}'::jsonb,
    now(),
    now()
  );

  select id into v_topic_id from public.topics where slug = 'percentages';
  if v_topic_id is null then
    raise exception 'FAIL: Seed topic percentages is missing';
  end if;

  insert into public.generators (slug, topic_id, name, description, is_active)
  values ('rls-test-inactive-gen', v_topic_id, 'Inactive Gen', 'Should be hidden', false)
  returning id into v_inactive_gen_id;

  -- 3. Test insert_generated_question atomic insert & duplicate-hash stored return (as service_role).
  select *
    into v_row
  from public.insert_generated_question(
    'percentages',
    'Original stem: What is 20% of 150?',
    '[{"id":"a","text":"25"},{"id":"b","text":"30"},{"id":"c","text":"35"},{"id":"d","text":"20"}]'::jsonb,
    'easy',
    45,
    'task3a-rls-test-hash-001',
    '{"option_id":"b","value":"30"}'::jsonb,
    '20% of 150 is 30.',
    '{"a":"calculation_slip","c":"wrong_formula","d":"misread"}'::jsonb,
    12345
  );

  if v_row.was_duplicate then
    raise exception 'FAIL: First insert unexpectedly reported was_duplicate = true';
  end if;

  -- Re-insert with same hash but DIFFERENT stem & option shuffle; MUST return STORED copy.
  select *
    into v_dup
  from public.insert_generated_question(
    'percentages',
    'DIFFERENT stem should not overwrite',
    '[{"id":"a","text":"30"},{"id":"b","text":"25"},{"id":"c","text":"20"},{"id":"d","text":"35"}]'::jsonb,
    'easy',
    45,
    'task3a-rls-test-hash-001',
    '{"option_id":"a","value":"30"}'::jsonb,
    'Duplicate explanation',
    '{}'::jsonb,
    99999
  );

  if not v_dup.was_duplicate then
    raise exception 'FAIL: Duplicate hash insert did not report was_duplicate = true';
  end if;
  if v_dup.body <> 'Original stem: What is 20% of 150?' then
    raise exception 'FAIL: Duplicate hash did not return stored stem';
  end if;
  if v_dup.options <> v_row.options then
    raise exception 'FAIL: Duplicate hash did not return stored options verbatim; got %', v_dup.options::text;
  end if;
  raise notice 'PASS 2: insert_generated_question persists atomically and returns stored stem/options on duplicate hash.';

  -- 4. Test rate-limit RPC (20 allowed, 21st rejected) and pruning of stale rows.
  insert into public.generation_rate_limits (user_id, created_at)
  values (student_a_id, now() - interval '2 hours');

  for v_i in 1..20 loop
    select public.check_and_record_generation_rate(student_a_id, 20, 60) into v_allowed;
    if not v_allowed then
      raise exception 'FAIL: Call % of 20 should have been allowed', v_i;
    end if;
  end loop;

  select count(*) into v_count
  from public.generation_rate_limits
  where user_id = student_a_id and created_at < now() - interval '1 hour';
  if v_count <> 0 then
    raise exception 'FAIL: Stale rate-limit rows older than 1 hour were not pruned (found %)', v_count;
  end if;

  select public.check_and_record_generation_rate(student_a_id, 20, 60) into v_allowed;
  if v_allowed then
    raise exception 'FAIL: 21st call inside 60 seconds should have been blocked';
  end if;
  raise notice 'PASS 3: Rate limit allows 20/min, blocks 21st, and prunes stale rows.';

  -- 5. Verify anon has NO access to generators, generation_rate_limits, answer_keys, or RPCs.
  set local role anon;

  begin
    select count(*) into v_count from public.generators;
    raise exception 'FAIL: anon could SELECT public.generators';
  exception
    when insufficient_privilege then null;
  end;

  begin
    select count(*) into v_count from public.generation_rate_limits;
    raise exception 'FAIL: anon could SELECT public.generation_rate_limits';
  exception
    when insufficient_privilege then null;
  end;

  begin
    select count(*) into v_count from public.answer_keys;
    raise exception 'FAIL: anon could SELECT public.answer_keys';
  exception
    when insufficient_privilege then null;
  end;

  begin
    perform public.check_and_record_generation_rate(student_a_id, 20, 60);
    raise exception 'FAIL: anon could EXECUTE check_and_record_generation_rate';
  exception
    when insufficient_privilege then null;
  end;

  begin
    perform public.insert_generated_question(
      'percentages', 'x', '[{"id":"a","text":"1"},{"id":"b","text":"2"},{"id":"c","text":"3"},{"id":"d","text":"4"}]'::jsonb,
      'easy', 45, 'anon-hash', '{"option_id":"a"}'::jsonb, '', '{}'::jsonb, 1
    );
    raise exception 'FAIL: anon could EXECUTE insert_generated_question';
  exception
    when insufficient_privilege then null;
  end;

  raise notice 'PASS 4: anon blocked from generators, rate limits, answer_keys, and both RPCs.';

  -- 6. Impersonate authenticated Student A.
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', student_a_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', student_a_id::text, 'role', 'authenticated')::text,
    true
  );

  -- Allowed: SELECT only the 4 granted columns on active generators.
  select count(*) into v_count
  from (select slug, name, description, default_seconds from public.generators) g;
  if v_count < 10 then
    raise exception 'FAIL: Expected at least 10 active generators visible to authenticated, saw %', v_count;
  end if;

  select count(*) into v_count
  from (select slug from public.generators where slug = 'rls-test-inactive-gen') g;
  if v_count <> 0 then
    raise exception 'FAIL: authenticated could see inactive generator row';
  end if;

  -- Denied: ungranted columns on generators.
  begin
    perform id from public.generators limit 1;
    raise exception 'FAIL: authenticated could SELECT ungranted column id on public.generators';
  exception
    when insufficient_privilege then null;
  end;

  -- Denied: writes on generators.
  begin
    insert into public.generators (slug, topic_id, name) values ('bad-gen', v_topic_id, 'Bad');
    raise exception 'FAIL: authenticated could INSERT into public.generators';
  exception
    when insufficient_privilege then null;
  end;

  begin
    update public.generators set name = 'Hacked' where slug = 'percentages';
    raise exception 'FAIL: authenticated could UPDATE public.generators';
  exception
    when insufficient_privilege then null;
  end;

  begin
    delete from public.generators where slug = 'percentages';
    raise exception 'FAIL: authenticated could DELETE from public.generators';
  exception
    when insufficient_privilege then null;
  end;

  -- Denied: generation_rate_limits (SELECT, INSERT, UPDATE, DELETE).
  begin
    select count(*) into v_count from public.generation_rate_limits;
    raise exception 'FAIL: authenticated could SELECT public.generation_rate_limits';
  exception
    when insufficient_privilege then null;
  end;

  begin
    insert into public.generation_rate_limits (user_id) values (student_a_id);
    raise exception 'FAIL: authenticated could INSERT into public.generation_rate_limits';
  exception
    when insufficient_privilege then null;
  end;

  begin
    delete from public.generation_rate_limits;
    raise exception 'FAIL: authenticated could DELETE from public.generation_rate_limits';
  exception
    when insufficient_privilege then null;
  end;

  -- Denied: answer_keys (including mistake_tags).
  begin
    select mistake_tags into v_dummy from public.answer_keys limit 1;
    raise exception 'FAIL: authenticated could SELECT mistake_tags from public.answer_keys';
  exception
    when insufficient_privilege then null;
  end;

  -- Denied: calling server-only RPCs.
  begin
    perform public.check_and_record_generation_rate(student_a_id, 20, 60);
    raise exception 'FAIL: authenticated could EXECUTE check_and_record_generation_rate';
  exception
    when insufficient_privilege then null;
  end;

  begin
    perform public.insert_generated_question(
      'percentages', 'x', '[{"id":"a","text":"1"},{"id":"b","text":"2"},{"id":"c","text":"3"},{"id":"d","text":"4"}]'::jsonb,
      'easy', 45, 'auth-hash', '{"option_id":"a"}'::jsonb, '', '{}'::jsonb, 1
    );
    raise exception 'FAIL: authenticated could EXECUTE insert_generated_question';
  exception
    when insufficient_privilege then null;
  end;

  raise notice 'PASS 5: authenticated restricted to 4 columns on active generators; blocked from writes, rate limits, answer_keys, and RPCs.';

  -- 7. Duplicate hash unique constraint check as postgres.
  reset role;
  begin
    insert into public.question_versions (
      question_id, version_number, body, options, difficulty, seconds, hash
    ) values (
      v_row.question_id,
      2,
      'Direct duplicate hash test',
      '[{"id":"a","text":"1"},{"id":"b","text":"2"},{"id":"c","text":"3"},{"id":"d","text":"4"}]'::jsonb,
      'easy',
      45,
      'task3a-rls-test-hash-001'
    );
    raise exception 'FAIL: question_versions accepted duplicate hash';
  exception
    when unique_violation then
      raise notice 'PASS 6: question_versions.hash unique constraint rejected duplicate hash.';
  end;
end
$$;

rollback;
