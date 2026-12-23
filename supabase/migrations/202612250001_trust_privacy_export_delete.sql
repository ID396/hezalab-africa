-- Trust, child/student privacy controls, locale preference, data export, and account deletion RPCs.

-- 1. Age bracket, guardian consent attestation, and preferred locale on profiles
alter table public.profiles
  add column if not exists age_bracket text not null default '13_to_15'
    check (age_bracket in ('under_13', '13_to_15', '16_to_17', '18_plus')),
  add column if not exists guardian_consent_confirmed boolean not null default false,
  add column if not exists preferred_locale text not null default 'en'
    check (preferred_locale in ('en', 'rw', 'fr', 'sw'));

grant update (age_bracket, guardian_consent_confirmed, preferred_locale)
  on table public.profiles to authenticated;

-- 2. Personal data portability export (GDPR Art. 20 / Rwanda Law 058/2021 right of access & portability)
create or replace function public.export_my_personal_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  profile_json jsonb;
  classrooms_json jsonb;
  progress_json jsonb;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select to_jsonb(p.*)
  into profile_json
  from public.profiles p
  where p.id = current_user_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'classroom_id', c.id,
    'classroom_name', c.name,
    'subject', c.subject,
    'grade', c.grade,
    'joined_at', cm.joined_at
  )), '[]'::jsonb)
  into classrooms_json
  from public.classroom_members cm
  join public.classrooms c on c.id = cm.classroom_id
  where cm.student_id = current_user_id;

  select coalesce(jsonb_agg(to_jsonb(r.*) order by r.completed_at desc), '[]'::jsonb)
  into progress_json
  from public.progress_records r
  where r.student_id = current_user_id;

  return jsonb_build_object(
    'exported_at', now(),
    'profile', coalesce(profile_json, '{}'::jsonb),
    'classroom_memberships', classrooms_json,
    'progress_records', progress_json
  );
end;
$$;

revoke all on function public.export_my_personal_data() from public, anon;
grant execute on function public.export_my_personal_data() to authenticated;

-- 3. Self-service account deletion (GDPR Art. 17 / COPPA / Rwanda Law 058/2021 right to erasure)
create or replace function public.delete_my_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  user_profile public.profiles%rowtype;
  other_admin_count integer := 0;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into user_profile
  from public.profiles
  where id = current_user_id
  for update;

  if not found then
    return false;
  end if;

  if user_profile.role = 'school' and nullif(trim(user_profile.school_name), '') is not null then
    select count(*)::integer into other_admin_count
    from public.profiles p
    where lower(trim(p.school_name)) = lower(trim(user_profile.school_name))
      and p.role = 'school'
      and p.role_approved
      and p.is_active
      and p.id <> current_user_id;

    if other_admin_count = 0 then
      raise exception 'Transfer school administrator responsibility to another approved admin before deleting the sole school admin account';
    end if;
  end if;

  -- Clean up pending onboarding rows referencing this user's auth email if present
  delete from public.student_onboarding_queue q
  using auth.users u
  where u.id = current_user_id
    and lower(q.email) = lower(u.email);

  delete from auth.users where id = current_user_id;
  return true;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 4. Persist age_bracket, guardian_consent_confirmed, and preferred_locale from sign-up metadata
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text := coalesce(new.raw_user_meta_data ->> 'requested_role', 'student');
  signup_age text := coalesce(new.raw_user_meta_data ->> 'age_bracket', '13_to_15');
  signup_locale text := coalesce(new.raw_user_meta_data ->> 'preferred_locale', 'en');
  signup_guardian boolean := coalesce((new.raw_user_meta_data ->> 'guardian_consent_confirmed')::boolean, false);
  queued_row public.student_onboarding_queue%rowtype;
begin
  if requested not in ('student', 'teacher', 'school') then
    requested := 'student';
  end if;
  if signup_age not in ('under_13', '13_to_15', '16_to_17', '18_plus') then
    signup_age := '13_to_15';
  end if;
  if signup_locale not in ('en', 'rw', 'fr', 'sw') then
    signup_locale := 'en';
  end if;

  if new.email is not null then
    select * into queued_row
    from public.student_onboarding_queue
    where lower(email) = lower(trim(new.email))
      and status = 'pending'
    order by created_at asc
    limit 1;
  end if;

  insert into public.profiles (
    id, full_name, role, requested_role, role_approved, grade_level, school_name,
    age_bracket, guardian_consent_confirmed, preferred_locale
  ) values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(trim(queued_row.full_name), ''),
      ''
    ),
    'student',
    requested,
    true,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'grade_level'), ''),
      nullif(trim(queued_row.grade_level), ''),
      ''
    ),
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'school_name'), ''),
      nullif(trim(queued_row.school_name), ''),
      ''
    ),
    signup_age,
    signup_guardian,
    signup_locale
  );

  if queued_row.id is not null then
    if queued_row.classroom_id is not null then
      insert into public.classroom_members (classroom_id, student_id)
      values (queued_row.classroom_id, new.id)
      on conflict (classroom_id, student_id) do nothing;
    end if;

    update public.student_onboarding_queue
    set status = 'claimed'
    where id = queued_row.id;
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
