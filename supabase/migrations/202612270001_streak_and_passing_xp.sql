-- Fix streak resets and pay experiment XP only for a passing quiz.
--
-- Streaks compared today with the last attempt at the *same* experiment, so
-- repeating an older lab reset an active streak (or counted one day twice).
-- XP was paid on the first attempt whatever the score; a pass is now 60%,
-- matching PASS_SCORE_PCT in src/utils/quizOutcome.ts.

-- The backfill runs only when the column is first added, so re-running this file
-- cannot mark newer failed attempts as already paid.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'progress_records' and column_name = 'xp_awarded'
  ) then
    alter table public.progress_records add column xp_awarded boolean not null default false;

    -- Until now the first attempt at each experiment always earned XP. Mark those
    -- attempts so nobody is paid twice. Nobody loses XP they already have.
    update public.progress_records r
    set xp_awarded = true
    where not exists (
      select 1 from public.progress_records earlier
      where earlier.student_id = r.student_id
        and earlier.experiment_id = r.experiment_id
        and (earlier.created_at, earlier.id) < (r.created_at, r.id)
    );
  end if;
end $$;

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
  earns_xp boolean;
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

  -- Streaks follow the learner's last active day across every experiment.
  select max(completed_at) into previous_completion_date
  from public.progress_records where student_id = current_user_id;

  -- XP is paid once per experiment, on the first passing attempt.
  select count(*)::integer, p_score >= 60 and not coalesce(bool_or(xp_awarded), false)
  into prior_attempts, earns_xp
  from public.progress_records
  where student_id = current_user_id and experiment_id = p_experiment_id;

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
    misconceptions_detected,
    xp_awarded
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
    stored_misconceptions,
    earns_xp
  ) returning id into new_record_id;

  update public.profiles
  set total_xp = total_xp + case when earns_xp then canonical_xp else 0 end,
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
