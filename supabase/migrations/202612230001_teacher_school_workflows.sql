-- Teacher & school workflow extensions:
-- 1) Assignment draft/publish lifecycle, standards codes, reusable rubrics, and rubric grading
-- 2) Bulk student onboarding CSV queue, atomic class transfer, and member deactivation
-- 3) Report scheduling and teacher moderation of AI-generated lab packages

-- 1. Profile active/deactivated lifecycle
alter table public.profiles
  add column if not exists is_active boolean not null default true,
  add column if not exists deactivated_at timestamptz;

create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('postgres', 'supabase_admin') then
    if new.id is distinct from old.id
      or new.role is distinct from old.role
      or new.role_approved is distinct from old.role_approved
      or new.requested_role is distinct from old.requested_role
      or new.total_xp is distinct from old.total_xp
      or new.streak_days is distinct from old.streak_days
      or new.created_at is distinct from old.created_at
      or new.is_active is distinct from old.is_active
      or new.deactivated_at is distinct from old.deactivated_at
      or (coalesce(trim(old.school_name), '') <> '' and new.school_name is distinct from old.school_name) then
      raise exception 'Only an administrator or server workflow can modify protected profile fields';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_profile_privileges() from public, anon, authenticated;

-- 2. Reusable assessment rubrics with curriculum standard mapping
create table if not exists public.assessment_rubrics (
  id uuid primary key default gen_random_uuid(),
  school_name text not null default '',
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  subject text not null check (subject in ('physics', 'chemistry', 'biology')),
  standard_code text not null default '',
  criteria jsonb not null default '[]'::jsonb,
  max_points integer not null default 100 check (max_points between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.assessment_rubrics enable row level security;

create index if not exists assessment_rubrics_school_idx on public.assessment_rubrics(school_name);
create index if not exists assessment_rubrics_owner_idx on public.assessment_rubrics(owner_id);

drop policy if exists "Rubrics readable by school members and owner" on public.assessment_rubrics;
create policy "Rubrics readable by school members and owner"
  on public.assessment_rubrics for select to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and nullif(trim(assessment_rubrics.school_name), '') is not null
        and lower(trim(p.school_name)) = lower(trim(assessment_rubrics.school_name))
    )
  );

drop policy if exists "Approved staff create rubrics" on public.assessment_rubrics;
create policy "Approved staff create rubrics"
  on public.assessment_rubrics for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('teacher', 'school')
        and p.role_approved
        and p.is_active
        and lower(trim(p.school_name)) = lower(trim(assessment_rubrics.school_name))
    )
  );

drop policy if exists "Owners or school admins update rubrics" on public.assessment_rubrics;
create policy "Owners or school admins update rubrics"
  on public.assessment_rubrics for update to authenticated
  using (
    owner_id = (select auth.uid())
    or public.can_access_school(school_name)
  )
  with check (
    owner_id = (select auth.uid())
    or public.can_access_school(school_name)
  );

drop policy if exists "Owners or school admins delete rubrics" on public.assessment_rubrics;
create policy "Owners or school admins delete rubrics"
  on public.assessment_rubrics for delete to authenticated
  using (
    owner_id = (select auth.uid())
    or public.can_access_school(school_name)
  );

-- 3. Teacher moderation for AI-generated lab packages
create table if not exists public.ai_generated_labs (
  id text primary key,
  school_name text not null default '',
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  subject text not null check (subject in ('physics', 'chemistry', 'biology')),
  grade_level text not null default '',
  curriculum_ref text not null default '',
  package_json jsonb not null,
  moderation_status text not null default 'pending_review'
    check (moderation_status in ('pending_review', 'approved', 'changes_requested', 'rejected')),
  moderation_notes text not null default '',
  moderated_by uuid references public.profiles(id) on delete set null,
  moderated_by_name text not null default '',
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.ai_generated_labs enable row level security;

create index if not exists ai_generated_labs_school_idx on public.ai_generated_labs(school_name);
create index if not exists ai_generated_labs_created_by_idx on public.ai_generated_labs(created_by);

drop policy if exists "AI labs visible to approved staff or approved school learners" on public.ai_generated_labs;
create policy "AI labs visible to approved staff or approved school learners"
  on public.ai_generated_labs for select to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active
        and nullif(trim(ai_generated_labs.school_name), '') is not null
        and lower(trim(p.school_name)) = lower(trim(ai_generated_labs.school_name))
        and (
          (p.role in ('teacher', 'school') and p.role_approved)
          or ai_generated_labs.moderation_status = 'approved'
        )
    )
  );

drop policy if exists "Approved staff create AI labs" on public.ai_generated_labs;
create policy "Approved staff create AI labs"
  on public.ai_generated_labs for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('teacher', 'school')
        and p.role_approved
        and p.is_active
        and lower(trim(p.school_name)) = lower(trim(ai_generated_labs.school_name))
    )
  );

drop policy if exists "Approved school staff moderate AI labs" on public.ai_generated_labs;
create policy "Approved school staff moderate AI labs"
  on public.ai_generated_labs for update to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('teacher', 'school')
        and p.role_approved
        and p.is_active
        and nullif(trim(ai_generated_labs.school_name), '') is not null
        and lower(trim(p.school_name)) = lower(trim(ai_generated_labs.school_name))
    )
  )
  with check (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('teacher', 'school')
        and p.role_approved
        and p.is_active
        and nullif(trim(ai_generated_labs.school_name), '') is not null
        and lower(trim(p.school_name)) = lower(trim(ai_generated_labs.school_name))
    )
  );

drop policy if exists "Creators or school admins delete AI labs" on public.ai_generated_labs;
create policy "Creators or school admins delete AI labs"
  on public.ai_generated_labs for delete to authenticated
  using (
    created_by = (select auth.uid())
    or public.can_access_school(school_name)
  );

-- 4. Assignments: draft/publish lifecycle, standard_code, rubric_id, and AI-lab validation
alter table public.assignments
  drop constraint if exists assignments_status_check,
  drop constraint if exists assignments_experiment_id_fkey;

alter table public.assignments
  add column if not exists standard_code text not null default '',
  add column if not exists rubric_id uuid references public.assessment_rubrics(id) on delete set null,
  add column if not exists published_at timestamptz;

alter table public.assignments
  add constraint assignments_status_check
  check (status in ('draft', 'active', 'completed', 'overdue'));

create index if not exists assignments_rubric_id_idx on public.assignments(rubric_id);

create or replace function public.set_assignment_assigned_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select count(*)::integer
  into new.assigned_count
  from public.classroom_members
  where classroom_id = new.classroom_id;

  if not exists (select 1 from public.experiment_catalog where id = new.experiment_id)
     and not exists (
       select 1 from public.ai_generated_labs g
       where g.id = new.experiment_id and g.moderation_status = 'approved'
     ) then
    raise exception 'Assignments must reference a core experiment or an educator-approved AI lab';
  end if;

  if tg_op = 'INSERT' then
    new.completed_count := 0;
    if coalesce(new.status, 'active') = 'draft' then
      new.status := 'draft';
      new.published_at := null;
    else
      new.published_at := coalesce(new.published_at, now());
      new.status := case
        when new.due_date < current_date then 'overdue'
        else 'active'
      end;
    end if;
  elsif old.status = 'draft' and new.status <> 'draft' then
    new.published_at := coalesce(new.published_at, now());
    new.status := case
      when new.due_date < current_date then 'overdue'
      else 'active'
    end;
  end if;

  return new;
end;
$$;

revoke all on function public.set_assignment_assigned_count() from public, anon, authenticated;

drop trigger if exists set_assignment_assigned_count_trigger on public.assignments;
create trigger set_assignment_assigned_count_trigger
  before insert or update of classroom_id, status, due_date, experiment_id on public.assignments
  for each row execute procedure public.set_assignment_assigned_count();

-- Keep draft assignments hidden from students until published
drop policy if exists "Assignments visible to class members and staff" on public.assignments;
create policy "Assignments visible to class members and staff"
  on public.assignments for select to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.classrooms c
      join public.profiles p on p.id = (select auth.uid())
      where c.id = classroom_id
        and p.role = 'school'
        and p.role_approved
        and p.is_active
        and lower(trim(p.school_name)) = lower(trim(c.school_name))
    )
    or (
      assignments.status <> 'draft'
      and exists (
        select 1 from public.classroom_members cm
        where cm.classroom_id = assignments.classroom_id
          and cm.student_id = (select auth.uid())
      )
    )
  );

-- 5. Rubric grading columns on progress_records
alter table public.progress_records
  add column if not exists teacher_score integer check (teacher_score between 0 and 100),
  add column if not exists rubric_scores jsonb,
  add column if not exists graded_at timestamptz,
  add column if not exists graded_by uuid references public.profiles(id) on delete set null;

create index if not exists progress_records_graded_by_idx on public.progress_records(graded_by);

create or replace function public.submit_experiment_result(
  p_client_record_id uuid,
  p_experiment_id text,
  p_score integer,
  p_observations text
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
  previous_completion_date date;
  canonical_title text;
  canonical_subject text;
  canonical_xp integer;
  learner_active boolean;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_score < 0 or p_score > 100 then raise exception 'Invalid score'; end if;
  if p_client_record_id is null then
    raise exception 'A client result identifier is required';
  end if;

  select is_active into learner_active
  from public.profiles where id = current_user_id for update;
  if learner_active is false then
    raise exception 'This account has been deactivated by its school administrator';
  end if;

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

  select max(completed_at) into previous_completion_date
  from public.progress_records where student_id = current_user_id;
  select not exists (
    select 1 from public.progress_records r
    where r.student_id = current_user_id and r.experiment_id = p_experiment_id
  ) into first_completion;

  insert into public.progress_records (
    client_record_id, student_id, experiment_id, experiment_title, subject, score, observations, teacher_feedback
  ) values (
    p_client_record_id,
    current_user_id,
    p_experiment_id,
    canonical_title,
    canonical_subject,
    p_score,
    coalesce(p_observations, ''),
    case when p_score >= 90 then 'Exceptional precision in scientific procedure.'
      else 'Good attempt. Review the quiz notes for deeper insights.' end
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

revoke all on function public.submit_experiment_result(uuid, text, integer, text) from public, anon;
grant execute on function public.submit_experiment_result(uuid, text, integer, text) to authenticated;

-- 6. Bulk CSV student onboarding queue, class transfer & member deactivation RPCs
create table if not exists public.student_onboarding_queue (
  id uuid primary key default gen_random_uuid(),
  school_name text not null,
  classroom_id uuid references public.classrooms(id) on delete set null,
  full_name text not null,
  email text not null,
  grade_level text not null default '',
  status text not null default 'pending' check (status in ('pending', 'claimed', 'deactivated')),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (school_name, email)
);

alter table public.student_onboarding_queue enable row level security;

create index if not exists student_onboarding_queue_classroom_idx on public.student_onboarding_queue(classroom_id);
create index if not exists student_onboarding_queue_created_by_idx on public.student_onboarding_queue(created_by);

drop policy if exists "Onboarding queue visible to same-school staff" on public.student_onboarding_queue;
create policy "Onboarding queue visible to same-school staff"
  on public.student_onboarding_queue for select to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('teacher', 'school')
        and p.role_approved
        and p.is_active
        and lower(trim(p.school_name)) = lower(trim(student_onboarding_queue.school_name))
    )
  );

drop policy if exists "Approved staff update onboarding status" on public.student_onboarding_queue;
create policy "Approved staff update onboarding status"
  on public.student_onboarding_queue for update to authenticated
  using (
    created_by = (select auth.uid())
    or public.can_access_school(school_name)
  )
  with check (
    created_by = (select auth.uid())
    or public.can_access_school(school_name)
  );

drop policy if exists "Approved staff delete onboarding rows" on public.student_onboarding_queue;
create policy "Approved staff delete onboarding rows"
  on public.student_onboarding_queue for delete to authenticated
  using (
    created_by = (select auth.uid())
    or public.can_access_school(school_name)
  );

create or replace function public.bulk_onboard_students(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_profile public.profiles%rowtype;
  row_item jsonb;
  target_name text;
  target_email text;
  target_grade text;
  target_class_id uuid;
  target_class_school text;
  matched_student_id uuid;
  enrolled_count integer := 0;
  queued_count integer := 0;
begin
  if actor_id is null then
    raise exception 'Authentication required';
  end if;

  select * into actor_profile from public.profiles where id = actor_id;
  if not found or actor_profile.role not in ('teacher', 'school') or not actor_profile.role_approved or not actor_profile.is_active then
    raise exception 'Approved active staff account required';
  end if;
  if nullif(trim(actor_profile.school_name), '') is null then
    raise exception 'Your account must belong to a school before onboarding students';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Student roster rows must be provided as a JSON array';
  end if;

  for row_item in select * from jsonb_array_elements(p_rows)
  loop
    target_name := trim(coalesce(row_item ->> 'fullName', ''));
    target_email := lower(trim(coalesce(row_item ->> 'email', '')));
    target_grade := trim(coalesce(row_item ->> 'gradeLevel', ''));
    target_class_id := nullif(trim(coalesce(row_item ->> 'classroomId', '')), '')::uuid;

    if target_name = '' or target_email = '' then
      continue;
    end if;

    if target_class_id is not null then
      select school_name into target_class_school
      from public.classrooms
      where id = target_class_id;

      if target_class_school is null or lower(trim(target_class_school)) <> lower(trim(actor_profile.school_name)) then
        raise exception 'Target classroom does not belong to your school';
      end if;
    end if;

    select u.id into matched_student_id
    from auth.users u
    join public.profiles p on p.id = u.id
    where lower(u.email) = target_email
      and p.role = 'student'
      and p.is_active
      and lower(trim(p.school_name)) = lower(trim(actor_profile.school_name))
    limit 1;

    if matched_student_id is not null then
      if target_class_id is not null then
        insert into public.classroom_members (classroom_id, student_id)
        values (target_class_id, matched_student_id)
        on conflict (classroom_id, student_id) do nothing;
      end if;
      enrolled_count := enrolled_count + 1;
    else
      insert into public.student_onboarding_queue (
        school_name, classroom_id, full_name, email, grade_level, status, created_by
      ) values (
        actor_profile.school_name, target_class_id, target_name, target_email, target_grade, 'pending', actor_id
      )
      on conflict (school_name, email) do update
        set full_name = excluded.full_name,
            classroom_id = coalesce(excluded.classroom_id, public.student_onboarding_queue.classroom_id),
            grade_level = nullif(excluded.grade_level, ''),
            status = 'pending';
      queued_count := queued_count + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'enrolledExisting', enrolled_count,
    'queuedPending', queued_count
  );
end;
$$;

revoke all on function public.bulk_onboard_students(jsonb) from public, anon;
grant execute on function public.bulk_onboard_students(jsonb) to authenticated;

create or replace function public.transfer_classroom_member(
  p_student_id uuid,
  p_from_classroom_id uuid,
  p_to_classroom_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_profile public.profiles%rowtype;
  from_class public.classrooms%rowtype;
  to_class public.classrooms%rowtype;
  student_profile public.profiles%rowtype;
begin
  if actor_id is null then
    raise exception 'Authentication required';
  end if;
  if p_from_classroom_id = p_to_classroom_id then
    return true;
  end if;

  select * into actor_profile from public.profiles where id = actor_id;
  select * into from_class from public.classrooms where id = p_from_classroom_id;
  select * into to_class from public.classrooms where id = p_to_classroom_id;
  select * into student_profile from public.profiles where id = p_student_id;

  if from_class.id is null or to_class.id is null or student_profile.id is null then
    raise exception 'Classroom or student record not found';
  end if;

  if lower(trim(from_class.school_name)) <> lower(trim(to_class.school_name))
     or lower(trim(student_profile.school_name)) <> lower(trim(to_class.school_name)) then
    raise exception 'Transfers are only allowed between classrooms in the same school';
  end if;

  if not (
    (actor_profile.role = 'school' and actor_profile.role_approved and lower(trim(actor_profile.school_name)) = lower(trim(to_class.school_name)))
    or (from_class.owner_id = actor_id and to_class.owner_id = actor_id and actor_profile.role_approved)
  ) then
    raise exception 'Only a school admin or the owner of both classrooms can transfer this learner';
  end if;

  if not student_profile.is_active then
    raise exception 'Reactivate the learner before transferring classrooms';
  end if;

  delete from public.classroom_members
  where classroom_id = p_from_classroom_id and student_id = p_student_id;

  insert into public.classroom_members (classroom_id, student_id)
  values (p_to_classroom_id, p_student_id)
  on conflict (classroom_id, student_id) do nothing;

  return true;
end;
$$;

revoke all on function public.transfer_classroom_member(uuid, uuid, uuid) from public, anon;
grant execute on function public.transfer_classroom_member(uuid, uuid, uuid) to authenticated;

create or replace function public.set_school_member_active(
  p_target_user_id uuid,
  p_active boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_profile public.profiles%rowtype;
  target_profile public.profiles%rowtype;
begin
  if actor_id is null then
    raise exception 'Authentication required';
  end if;
  if actor_id = p_target_user_id then
    raise exception 'Administrators cannot deactivate their own account';
  end if;

  select * into actor_profile from public.profiles where id = actor_id;
  select * into target_profile from public.profiles where id = p_target_user_id;

  if not found or actor_profile.role <> 'school' or not actor_profile.role_approved or not actor_profile.is_active then
    raise exception 'Approved school administrator privileges required';
  end if;
  if nullif(trim(actor_profile.school_name), '') is null
     or lower(trim(target_profile.school_name)) <> lower(trim(actor_profile.school_name)) then
    raise exception 'Cannot modify accounts belonging to another school';
  end if;
  if target_profile.role = 'school' then
    raise exception 'Contact a platform administrator to deactivate a school admin account';
  end if;

  update public.profiles
  set is_active = p_active,
      deactivated_at = case when p_active then null else now() end
  where id = p_target_user_id;

  if not p_active then
    delete from public.classroom_members where student_id = p_target_user_id;
  end if;

  return true;
end;
$$;

revoke all on function public.set_school_member_active(uuid, boolean) from public, anon;
grant execute on function public.set_school_member_active(uuid, boolean) to authenticated;

-- 7. Recurring report schedules
create table if not exists public.report_schedules (
  id uuid primary key default gen_random_uuid(),
  school_name text not null default '',
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  report_type text not null check (report_type in ('progress_summary', 'assignment_compliance', 'standards_mastery')),
  frequency text not null check (frequency in ('weekly', 'biweekly', 'monthly')),
  day_of_week text not null default 'Friday',
  recipient_email text not null,
  classroom_id uuid references public.classrooms(id) on delete set null,
  is_active boolean not null default true,
  last_run_at timestamptz,
  next_run_at date not null default current_date + 7,
  created_at timestamptz not null default now()
);

alter table public.report_schedules enable row level security;

create index if not exists report_schedules_created_by_idx on public.report_schedules(created_by);
create index if not exists report_schedules_classroom_idx on public.report_schedules(classroom_id);

drop policy if exists "Schedules readable by creator or school admin" on public.report_schedules;
create policy "Schedules readable by creator or school admin"
  on public.report_schedules for select to authenticated
  using (
    created_by = (select auth.uid())
    or public.can_access_school(school_name)
  );

drop policy if exists "Approved staff create report schedules" on public.report_schedules;
create policy "Approved staff create report schedules"
  on public.report_schedules for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('teacher', 'school')
        and p.role_approved
        and p.is_active
        and lower(trim(p.school_name)) = lower(trim(report_schedules.school_name))
    )
  );

drop policy if exists "Creators or school admins update report schedules" on public.report_schedules;
create policy "Creators or school admins update report schedules"
  on public.report_schedules for update to authenticated
  using (
    created_by = (select auth.uid())
    or public.can_access_school(school_name)
  )
  with check (
    created_by = (select auth.uid())
    or public.can_access_school(school_name)
  );

drop policy if exists "Creators or school admins delete report schedules" on public.report_schedules;
create policy "Creators or school admins delete report schedules"
  on public.report_schedules for delete to authenticated
  using (
    created_by = (select auth.uid())
    or public.can_access_school(school_name)
  );

-- 8. Least-privilege table & column grants for new columns/tables
grant insert (title, classroom_id, experiment_id, due_date, instructions, status, created_by, standard_code, rubric_id)
  on table public.assignments to authenticated;
grant update (title, experiment_id, due_date, instructions, status, standard_code, rubric_id)
  on table public.assignments to authenticated;

grant update (teacher_feedback, teacher_score, rubric_scores, graded_at, graded_by)
  on table public.progress_records to authenticated;

grant select, insert, update, delete on table public.assessment_rubrics to authenticated;
grant select, insert, update, delete on table public.ai_generated_labs to authenticated;
grant select, update, delete on table public.student_onboarding_queue to authenticated;
grant select, insert, update, delete on table public.report_schedules to authenticated;

-- 9. Auto-claim pending CSV student onboarding entries when a learner registers
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text := coalesce(new.raw_user_meta_data ->> 'requested_role', 'student');
  queued_row public.student_onboarding_queue%rowtype;
begin
  if requested not in ('student', 'teacher', 'school') then
    requested := 'student';
  end if;

  if new.email is not null then
    select * into queued_row
    from public.student_onboarding_queue
    where lower(email) = lower(trim(new.email))
      and status = 'pending'
    order by created_at asc
    limit 1;
  end if;

  insert into public.profiles (id, full_name, role, requested_role, role_approved, grade_level, school_name)
  values (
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
    )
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
