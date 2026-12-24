-- Outcome analytics telemetry (attempts, time-on-task, misconceptions)
-- and privacy/consent/data-minimization/retention policies.

-- 1. User consent, minimization, and retention preferences on profiles
alter table public.profiles
  add column if not exists analytics_consent boolean not null default false,
  add column if not exists analytics_consent_at timestamptz,
  add column if not exists telemetry_minimized boolean not null default true,
  add column if not exists data_retention_days integer not null default 365
    check (data_retention_days in (90, 180, 365, 730));

grant update (analytics_consent, analytics_consent_at, telemetry_minimized, data_retention_days)
  on table public.profiles to authenticated;

-- 2. School-level data governance & retention policy
create table if not exists public.school_data_policies (
  school_name text primary key,
  retention_days integer not null default 365 check (retention_days in (90, 180, 365, 730)),
  require_guardian_consent_under_16 boolean not null default true,
  minimize_student_telemetry boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.school_data_policies enable row level security;

create index if not exists school_data_policies_updated_by_idx on public.school_data_policies(updated_by);

drop policy if exists "School data policies readable by same-school members" on public.school_data_policies;
create policy "School data policies readable by same-school members"
  on public.school_data_policies for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and lower(trim(p.school_name)) = lower(trim(school_data_policies.school_name))
    )
  );

drop policy if exists "Approved school admins insert school policy" on public.school_data_policies;
create policy "Approved school admins insert school policy"
  on public.school_data_policies for insert to authenticated
  with check (public.can_access_school(school_name));

drop policy if exists "Approved school admins update school policy" on public.school_data_policies;
create policy "Approved school admins update school policy"
  on public.school_data_policies for update to authenticated
  using (public.can_access_school(school_name))
  with check (public.can_access_school(school_name));

grant select, insert, update on table public.school_data_policies to authenticated;

-- 3. Outcome telemetry columns on progress_records
alter table public.progress_records
  add column if not exists attempt_number integer not null default 1 check (attempt_number >= 1),
  add column if not exists time_on_task_seconds integer not null default 0
    check (time_on_task_seconds between 0 and 14400),
  add column if not exists misconceptions_detected text[] not null default '{}';

-- Replace previous 4-argument overload so PostgREST RPC resolution stays unambiguous
drop function if exists public.submit_experiment_result(uuid, text, integer, text);

create or replace function public.submit_experiment_result(
  p_client_record_id uuid,
  p_experiment_id text,
  p_score integer,
  p_observations text,
  p_time_on_task_seconds integer default 0,
  p_misconceptions text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  new_record_id uuid;
  first_completion boolean;
  prior_attempts integer := 0;
  previous_completion_date date;
  canonical_title text;
  canonical_subject text;
  canonical_xp integer;
  learner_active boolean;
  learner_consent boolean;
  learner_minimized boolean;
  learner_school text;
  school_minimized boolean := false;
  stored_seconds integer := 0;
  stored_misconceptions text[] := '{}';
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_score < 0 or p_score > 100 then raise exception 'Invalid score'; end if;
  if p_client_record_id is null then
    raise exception 'A client result identifier is required';
  end if;

  select is_active, analytics_consent, telemetry_minimized, school_name
  into learner_active, learner_consent, learner_minimized, learner_school
  from public.profiles where id = current_user_id for update;

  if learner_active is false then
    raise exception 'This account has been deactivated by its school administrator';
  end if;

  if nullif(trim(learner_school), '') is not null then
    select coalesce(s.minimize_student_telemetry, false)
    into school_minimized
    from public.school_data_policies s
    where lower(trim(s.school_name)) = lower(trim(learner_school));
  end if;

  -- Respect consent & data minimization: suppress optional time-on-task when minimized or unconsented
  if coalesce(learner_consent, false) and not coalesce(learner_minimized, true) and not coalesce(school_minimized, false) then
    stored_seconds := greatest(0, least(14400, coalesce(p_time_on_task_seconds, 0)));
  end if;
  stored_misconceptions := (coalesce(p_misconceptions, '{}'))[1:10];

  select id into new_record_id
  from public.progress_records
  where student_id = current_user_id and client_record_id = p_client_record_id;
  if new_record_id is not null then return new_record_id; end if;

  select title, subject, xp_reward into canonical_title, canonical_subject, canonical_xp
  from public.experiment_catalog where id = p_experiment_id;

  if canonical_title is null then
    select g.title, g.subject, coalesce((g.package_json ->> 'xpReward')::integer, 120)
    into canonical_title, canonical_subject, canonical_xp
    from public.ai_generated_labs g
    where g.id = p_experiment_id and g.moderation_status = 'approved';
  end if;

  if canonical_title is null then raise exception 'Unknown or unapproved experiment'; end if;

  select max(completed_at), count(*)::integer
  into previous_completion_date, prior_attempts
  from public.progress_records
  where student_id = current_user_id and experiment_id = p_experiment_id;

  if previous_completion_date is null then
    select max(completed_at) into previous_completion_date
    from public.progress_records where student_id = current_user_id;
  end if;

  first_completion := prior_attempts = 0;

  insert into public.progress_records (
    client_record_id,
    student_id,
    experiment_id,
    experiment_title,
    subject,
    score,
    observations,
    teacher_feedback,
    attempt_number,
    time_on_task_seconds,
    misconceptions_detected
  ) values (
    p_client_record_id,
    current_user_id,
    p_experiment_id,
    canonical_title,
    canonical_subject,
    p_score,
    coalesce(p_observations, ''),
    case when p_score >= 90 then 'Exceptional precision in scientific procedure.'
      else 'Good attempt. Review the quiz notes for deeper insights.' end,
    prior_attempts + 1,
    stored_seconds,
    stored_misconceptions
  ) returning id into new_record_id;

  update public.profiles
  set total_xp = total_xp + case when first_completion then canonical_xp else 0 end,
      streak_days = case
        when previous_completion_date = current_date then streak_days
        when previous_completion_date = current_date - 1 then streak_days + 1
        else 1
      end
  where id = current_user_id;

  insert into public.assignment_submissions (assignment_id, student_id, progress_record_id)
  select a.id, current_user_id, new_record_id
  from public.assignments a
  join public.classroom_members cm on cm.classroom_id = a.classroom_id
  where a.experiment_id = p_experiment_id
    and cm.student_id = current_user_id
    and a.status in ('active', 'overdue')
  on conflict (assignment_id, student_id) do nothing;

  update public.assignments a
  set completed_count = (
        select count(*)::integer
        from public.assignment_submissions s
        join public.classroom_members cm
          on cm.classroom_id = a.classroom_id and cm.student_id = s.student_id
        where s.assignment_id = a.id
      ),
      status = case
        when a.assigned_count > 0
          and (
            select count(*)::integer
            from public.assignment_submissions s
            join public.classroom_members cm
              on cm.classroom_id = a.classroom_id and cm.student_id = s.student_id
            where s.assignment_id = a.id
          ) >= a.assigned_count
          then 'completed'
        when a.due_date < current_date then 'overdue'
        else 'active'
      end
  where a.experiment_id = p_experiment_id
    and a.status <> 'draft'
    and exists (
      select 1 from public.classroom_members cm
      where cm.classroom_id = a.classroom_id and cm.student_id = current_user_id
    );

  return new_record_id;
end;
$$;

revoke all on function public.submit_experiment_result(uuid, text, integer, text, integer, text[]) from public, anon;
grant execute on function public.submit_experiment_result(uuid, text, integer, text, integer, text[]) to authenticated;

-- 4. Retention enforcement RPC: minimizes/purges expired telemetry while preserving academic completion
create or replace function public.cleanup_expired_analytics_records(p_school_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  effective_days integer := 365;
  minimized_records integer := 0;
  purged_queue integer := 0;
begin
  if actor_id is null or not public.can_access_school(p_school_name) then
    raise exception 'Approved school administrator privileges required';
  end if;

  select coalesce(s.retention_days, 365)
  into effective_days
  from public.school_data_policies s
  where lower(trim(s.school_name)) = lower(trim(p_school_name));

  update public.progress_records pr
  set time_on_task_seconds = 0,
      misconceptions_detected = '{}'
  from public.profiles st
  where st.id = pr.student_id
    and lower(trim(st.school_name)) = lower(trim(p_school_name))
    and pr.created_at < now() - make_interval(days => greatest(90, least(effective_days, coalesce(st.data_retention_days, effective_days))))
    and (pr.time_on_task_seconds > 0 or cardinality(pr.misconceptions_detected) > 0);
  get diagnostics minimized_records = row_count;

  delete from public.student_onboarding_queue q
  where lower(trim(q.school_name)) = lower(trim(p_school_name))
    and q.status <> 'pending'
    and q.created_at < now() - make_interval(days => effective_days);
  get diagnostics purged_queue = row_count;

  return jsonb_build_object(
    'minimizedTelemetryRecords', minimized_records,
    'purgedOnboardingRows', purged_queue,
    'retentionDays', effective_days
  );
end;
$$;

revoke all on function public.cleanup_expired_analytics_records(text) from public, anon;
grant execute on function public.cleanup_expired_analytics_records(text) to authenticated;
