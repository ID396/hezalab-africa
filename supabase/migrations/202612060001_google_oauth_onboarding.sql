-- Support Google OAuth user metadata ('name' fallback) and one-time workspace onboarding.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text := coalesce(new.raw_user_meta_data ->> 'requested_role', 'student');
begin
  if requested not in ('student', 'teacher', 'school') then
    requested := 'student';
  end if;

  insert into public.profiles (id, full_name, role, requested_role, role_approved, grade_level, school_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      ''
    ),
    'student',
    requested,
    true,
    coalesce(new.raw_user_meta_data ->> 'grade_level', ''),
    coalesce(new.raw_user_meta_data ->> 'school_name', '')
  );
  return new;
end;
$$;

create or replace function public.complete_workspace_onboarding(
  p_full_name text,
  p_requested_role text,
  p_grade_level text,
  p_school_name text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  existing_profile public.profiles%rowtype;
  cleaned_name text := trim(coalesce(p_full_name, ''));
  cleaned_school text := trim(coalesce(p_school_name, ''));
  cleaned_grade text := trim(coalesce(p_grade_level, ''));
  cleaned_role text := coalesce(p_requested_role, 'student');
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if cleaned_role not in ('student', 'teacher', 'school') then
    raise exception 'Invalid requested role';
  end if;
  if length(cleaned_name) = 0 then
    raise exception 'Full name is required';
  end if;
  if length(cleaned_school) = 0 then
    raise exception 'School name is required';
  end if;

  select * into existing_profile
  from public.profiles
  where id = current_user_id
  for update;

  if not found then
    raise exception 'Profile not found';
  end if;

  if coalesce(trim(existing_profile.school_name), '') <> '' or existing_profile.role <> 'student' then
    raise exception 'Workspace onboarding has already been completed';
  end if;

  update public.profiles
  set full_name = cleaned_name,
      requested_role = cleaned_role,
      grade_level = case when cleaned_role = 'student' then cleaned_grade else '' end,
      school_name = cleaned_school
  where id = current_user_id;
end;
$$;

revoke all on function public.complete_workspace_onboarding(text, text, text, text) from public, anon;
grant execute on function public.complete_workspace_onboarding(text, text, text, text) to authenticated;
