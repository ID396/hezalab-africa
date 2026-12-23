create table if not exists public.platform_admin_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null,
  requested_role text not null check (requested_role in ('teacher', 'school')),
  decision text not null check (decision in ('approved', 'declined')),
  created_at timestamptz not null default now()
);

alter table public.platform_admin_audit enable row level security;
revoke all on public.platform_admin_audit from anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'hezalab_admin', 'false') = 'true';
$$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

create or replace function public.list_pending_staff_requests()
returns table (
  user_id uuid,
  email text,
  full_name text,
  requested_role text,
  grade_level text,
  school_name text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  return query
  select p.id, u.email::text, p.full_name, p.requested_role, p.grade_level, p.school_name, p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.role = 'student'
    and p.requested_role in ('teacher', 'school')
  order by p.created_at;
end;
$$;

revoke all on function public.list_pending_staff_requests() from public, anon;
grant execute on function public.list_pending_staff_requests() to authenticated;

create or replace function public.review_staff_role_request(p_user_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_requested_role text;
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  select p.requested_role
  into target_requested_role
  from public.profiles p
  where p.id = p_user_id
    and p.role = 'student'
    and p.requested_role in ('teacher', 'school')
  for update;

  if target_requested_role is null then
    raise exception 'No pending staff request exists for this account';
  end if;

  if p_approve then
    update public.profiles
    set role = target_requested_role,
        role_approved = true
    where id = p_user_id;
  else
    update public.profiles
    set requested_role = 'student'
    where id = p_user_id;
  end if;

  insert into public.platform_admin_audit (actor_id, target_user_id, requested_role, decision)
  values (auth.uid(), p_user_id, target_requested_role, case when p_approve then 'approved' else 'declined' end);
end;
$$;

revoke all on function public.review_staff_role_request(uuid, boolean) from public, anon;
grant execute on function public.review_staff_role_request(uuid, boolean) to authenticated;
