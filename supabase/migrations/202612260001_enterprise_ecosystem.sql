-- Enterprise ecosystem: institution branding, school-scoped API keys,
-- outbound webhooks, xAPI learning-records export, and platform-admin
-- school offboarding. Follows the least-privilege patterns from
-- 202612220001_least_privilege_hardening.sql and 202612240001_analytics_outcomes_and_privacy.sql.

-- 1. Institution branding (logo, display name, primary color) keyed by school_name
create table if not exists public.school_branding (
  school_name text primary key,
  display_name text not null default '',
  logo_url text not null default '',
  primary_color text not null default '#b45309'
    check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.school_branding enable row level security;

create index if not exists school_branding_updated_by_idx on public.school_branding(updated_by);

drop policy if exists "School branding readable by same-school members" on public.school_branding;
create policy "School branding readable by same-school members"
  on public.school_branding for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and lower(trim(p.school_name)) = lower(trim(school_branding.school_name))
    )
  );

drop policy if exists "Approved school admins insert school branding" on public.school_branding;
create policy "Approved school admins insert school branding"
  on public.school_branding for insert to authenticated
  with check (public.can_access_school(school_name));

drop policy if exists "Approved school admins update school branding" on public.school_branding;
create policy "Approved school admins update school branding"
  on public.school_branding for update to authenticated
  using (public.can_access_school(school_name))
  with check (public.can_access_school(school_name));

drop policy if exists "Approved school admins delete school branding" on public.school_branding;
create policy "Approved school admins delete school branding"
  on public.school_branding for delete to authenticated
  using (public.can_access_school(school_name));

revoke all on table public.school_branding from public, anon, authenticated;
grant select, insert, update, delete on table public.school_branding to authenticated;

-- 2. School-scoped API keys. Only the SHA-256 hash is stored; the plaintext
--    key (prefix "hlk_") is shown once at creation time by the client.
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  school_name text not null,
  name text not null,
  key_prefix text not null,
  key_hash text not null unique,
  scopes text[] not null default '{read}',
  created_by uuid references public.profiles(id) on delete set null,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.api_keys enable row level security;

create index if not exists api_keys_school_name_idx on public.api_keys(school_name);
create index if not exists api_keys_key_hash_idx on public.api_keys(key_hash);

drop policy if exists "School admins manage their api keys" on public.api_keys;
create policy "School admins manage their api keys"
  on public.api_keys for all to authenticated
  using (public.can_access_school(school_name))
  with check (public.can_access_school(school_name));

revoke all on table public.api_keys from public, anon, authenticated;
grant select, insert, update, delete on table public.api_keys to authenticated;

-- 3. Outbound webhook endpoints and delivery log. Endpoints are managed by
--    approved school admins; deliveries are written by the server-side
--    dispatcher (service role) and are read-only for clients.
create table if not exists public.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  school_name text not null,
  url text not null check (url ~ '^https://'),
  events text[] not null default '{}',
  secret text not null,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.webhook_endpoints enable row level security;

create index if not exists webhook_endpoints_school_name_idx on public.webhook_endpoints(school_name);

drop policy if exists "School admins manage their webhook endpoints" on public.webhook_endpoints;
create policy "School admins manage their webhook endpoints"
  on public.webhook_endpoints for all to authenticated
  using (public.can_access_school(school_name))
  with check (public.can_access_school(school_name));

revoke all on table public.webhook_endpoints from public, anon, authenticated;
grant select, insert, update, delete on table public.webhook_endpoints to authenticated;

create table if not exists public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references public.webhook_endpoints(id) on delete cascade,
  event text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'delivered', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  response_status integer,
  last_attempt_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.webhook_deliveries enable row level security;

create index if not exists webhook_deliveries_endpoint_id_idx on public.webhook_deliveries(endpoint_id);
create index if not exists webhook_deliveries_status_idx on public.webhook_deliveries(status);

drop policy if exists "School admins read their webhook deliveries" on public.webhook_deliveries;
create policy "School admins read their webhook deliveries"
  on public.webhook_deliveries for select to authenticated
  using (
    exists (
      select 1
      from public.webhook_endpoints e
      where e.id = webhook_deliveries.endpoint_id
        and public.can_access_school(e.school_name)
    )
  );

revoke all on table public.webhook_deliveries from public, anon, authenticated;
grant select on table public.webhook_deliveries to authenticated;

-- 4. Audit trail for platform-admin school actions (offboarding, etc.)
create table if not exists public.platform_school_actions (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  school_name text not null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.platform_school_actions enable row level security;
revoke all on table public.platform_school_actions from public, anon, authenticated;

create index if not exists platform_school_actions_school_idx on public.platform_school_actions(school_name);
create index if not exists platform_school_actions_actor_id_idx on public.platform_school_actions(actor_id);

-- 5. Platform-admin helpers: list schools for offboarding review
create or replace function public.list_schools_for_offboarding()
returns table (
  school_name text,
  total_members bigint,
  active_members bigint,
  school_admins bigint,
  oldest_member_at timestamptz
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
  select
    p.school_name,
    count(*)::bigint,
    count(*) filter (where p.is_active)::bigint,
    count(*) filter (where p.role = 'school' and p.role_approved)::bigint,
    min(p.created_at)
  from public.profiles p
  where nullif(trim(p.school_name), '') is not null
  group by p.school_name
  order by p.school_name;
end;
$$;

revoke all on function public.list_schools_for_offboarding() from public, anon;
grant execute on function public.list_schools_for_offboarding() to authenticated;

-- 6. Offboard a school: deactivate every member profile, revoke API keys,
--    disable webhook endpoints, and remove institution branding. Data is
--    retained for audit/retention-policy windows; nothing is hard-deleted.
create or replace function public.offboard_school(p_school_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_name text := nullif(trim(p_school_name), '');
  deactivated_members integer := 0;
  removed_memberships integer := 0;
  revoked_keys integer := 0;
  disabled_endpoints integer := 0;
  removed_branding integer := 0;
begin
  if not public.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if normalized_name is null then
    raise exception 'A school name is required';
  end if;

  update public.profiles
  set is_active = false,
      deactivated_at = now()
  where lower(trim(school_name)) = lower(normalized_name)
    and is_active;
  get diagnostics deactivated_members = row_count;

  delete from public.classroom_members cm
  using public.profiles p
  where p.id = cm.student_id
    and lower(trim(p.school_name)) = lower(normalized_name);
  get diagnostics removed_memberships = row_count;

  update public.api_keys
  set revoked_at = now()
  where lower(trim(school_name)) = lower(normalized_name)
    and revoked_at is null;
  get diagnostics revoked_keys = row_count;

  update public.webhook_endpoints
  set is_active = false, updated_at = now()
  where lower(trim(school_name)) = lower(normalized_name)
    and is_active;
  get diagnostics disabled_endpoints = row_count;

  delete from public.school_branding
  where lower(trim(school_name)) = lower(normalized_name);
  get diagnostics removed_branding = row_count;

  insert into public.platform_school_actions (actor_id, school_name, action, details)
  values (
    auth.uid(),
    normalized_name,
    'offboard',
    jsonb_build_object(
      'deactivated_members', deactivated_members,
      'removed_classroom_memberships', removed_memberships,
      'revoked_api_keys', revoked_keys,
      'disabled_webhook_endpoints', disabled_endpoints,
      'removed_branding_rows', removed_branding
    )
  );

  return jsonb_build_object(
    'school_name', normalized_name,
    'deactivated_members', deactivated_members,
    'removed_classroom_memberships', removed_memberships,
    'revoked_api_keys', revoked_keys,
    'disabled_webhook_endpoints', disabled_endpoints,
    'removed_branding_rows', removed_branding
  );
end;
$$;

revoke all on function public.offboard_school(text) from public, anon;
grant execute on function public.offboard_school(text) to authenticated;

-- 7. Extend the personal-data export with xAPI 1.0.3 learning records derived
--    from progress_records, so schools can ingest results into any LRS.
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
  learning_records_json jsonb;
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

  select coalesce(jsonb_agg(statement.statement order by statement.completed_at desc), '[]'::jsonb)
  into learning_records_json
  from (
    select
      r.completed_at,
      jsonb_build_object(
        'id', 'hezalab-' || r.id::text,
        'actor', jsonb_build_object(
          'objectType', 'Agent',
          'account', jsonb_build_object(
            'homePage', 'https://hezalab.africa',
            'name', current_user_id::text
          )
        ),
        'verb', jsonb_build_object(
          'id', 'http://adlnet.gov/expapi/verbs/completed',
          'display', jsonb_build_object('en-US', 'completed')
        ),
        'object', jsonb_build_object(
          'objectType', 'Activity',
          'id', 'https://hezalab.africa/activities/' || r.experiment_id,
          'definition', jsonb_build_object(
            'type', 'http://adlnet.gov/expapi/activities/cmi.interaction',
            'name', jsonb_build_object('en-US', r.experiment_title)
          )
        ),
        'result', jsonb_build_object(
          'score', jsonb_build_object(
            'raw', r.score,
            'scaled', round(r.score::numeric / 100.0, 2)
          ),
          'success', r.score >= 70
        ),
        'context', jsonb_build_object(
          'platform', 'HezaLab Africa',
          'language', 'en-US'
        ),
        'timestamp', r.completed_at,
        'version', '1.0.3'
      ) as statement
    from public.progress_records r
    where r.student_id = current_user_id
  ) statement;

  return jsonb_build_object(
    'exported_at', now(),
    'profile', coalesce(profile_json, '{}'::jsonb),
    'classroom_memberships', classrooms_json,
    'progress_records', progress_json,
    'learning_records', learning_records_json
  );
end;
$$;

revoke all on function public.export_my_personal_data() from public, anon;
grant execute on function public.export_my_personal_data() to authenticated;
