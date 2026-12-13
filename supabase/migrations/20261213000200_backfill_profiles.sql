-- Task 2b: Idempotent backfill creating a student/free profile for every auth.users row without one.
-- Does not alter any RLS policy, trigger, or grant.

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
where not exists (
  select 1
  from public.profiles p
  where p.id = u.id
)
on conflict (id) do nothing;
