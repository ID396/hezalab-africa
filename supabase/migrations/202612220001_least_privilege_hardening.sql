-- Least-privilege hardening for public schema grants, column-level writes,
-- cross-school isolation, authoritative assignment counts, and audit indexes.

-- 1. Restrict school-wide directory/progress access to approved school administrators
--    with a non-empty school_name, so teachers only see students in classrooms they own.
create or replace function public.can_access_school(target_school_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(trim(target_school_name), '') is not null
    and exists (
      select 1 from public.profiles viewer
      where viewer.id = (select auth.uid())
        and viewer.role = 'school'
        and viewer.role_approved
        and lower(trim(viewer.school_name)) = lower(trim(target_school_name))
    );
$$;

revoke all on function public.can_access_school(text) from public, anon;
grant execute on function public.can_access_school(text) to authenticated;

-- 2. Prevent cross-school enrollment via classroom_members INSERT or join_classroom_by_code().
drop policy if exists "Class owners add memberships" on public.classroom_members;
create policy "Class owners add memberships"
  on public.classroom_members for insert to authenticated
  with check (
    exists (
      select 1
      from public.classrooms c
      join public.profiles s on s.id = student_id
      where c.id = classroom_id
        and c.owner_id = (select auth.uid())
        and s.role = 'student'
        and s.role_approved
        and (
          nullif(trim(c.school_name), '') is null
          or lower(trim(s.school_name)) = lower(trim(c.school_name))
        )
    )
  );

create or replace function public.join_classroom_by_code(p_invite_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  student_profile public.profiles%rowtype;
  target_class public.classrooms%rowtype;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into student_profile
  from public.profiles p
  where p.id = current_user_id
    and p.role = 'student'
    and p.role_approved;

  if not found then
    raise exception 'Only approved student accounts can join a classroom';
  end if;

  select c.* into target_class
  from public.classroom_invites i
  join public.classrooms c on c.id = i.classroom_id
  where i.invite_code = upper(trim(p_invite_code));

  if target_class.id is null then
    raise exception 'Classroom invite code not found';
  end if;

  if nullif(trim(target_class.school_name), '') is not null
     and lower(trim(student_profile.school_name)) <> lower(trim(target_class.school_name)) then
    raise exception 'This classroom invite belongs to another school';
  end if;

  insert into public.classroom_members (classroom_id, student_id)
  values (target_class.id, current_user_id)
  on conflict (classroom_id, student_id) do nothing;

  return target_class.name;
end;
$$;

revoke all on function public.join_classroom_by_code(text) from public, anon;
grant execute on function public.join_classroom_by_code(text) to authenticated;

-- 3. Authoritative assignment counts and status synchronization.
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

  if tg_op = 'INSERT' then
    new.completed_count := 0;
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
  before insert or update of classroom_id on public.assignments
  for each row execute procedure public.set_assignment_assigned_count();

create or replace function public.sync_classroom_assignment_counts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_class_id uuid := coalesce(new.classroom_id, old.classroom_id);
  member_total integer;
begin
  select count(*)::integer into member_total
  from public.classroom_members
  where classroom_id = target_class_id;

  update public.assignments a
  set assigned_count = member_total,
      completed_count = (
        select count(*)::integer
        from public.assignment_submissions s
        join public.classroom_members cm
          on cm.classroom_id = a.classroom_id and cm.student_id = s.student_id
        where s.assignment_id = a.id
      ),
      status = case
        when member_total > 0 and (
          select count(*)::integer
          from public.assignment_submissions s
          join public.classroom_members cm
            on cm.classroom_id = a.classroom_id and cm.student_id = s.student_id
          where s.assignment_id = a.id
        ) >= member_total then 'completed'
        when a.due_date < current_date then 'overdue'
        else 'active'
      end
  where a.classroom_id = target_class_id;

  return coalesce(new, old);
end;
$$;

revoke all on function public.sync_classroom_assignment_counts() from public, anon, authenticated;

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
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_score < 0 or p_score > 100 then raise exception 'Invalid score'; end if;
  if p_client_record_id is null then
    raise exception 'A client result identifier is required';
  end if;

  perform 1 from public.profiles where id = current_user_id for update;
  select id into new_record_id
  from public.progress_records
  where student_id = current_user_id and client_record_id = p_client_record_id;
  if new_record_id is not null then return new_record_id; end if;

  select title, subject, xp_reward into canonical_title, canonical_subject, canonical_xp
  from public.experiment_catalog where id = p_experiment_id;
  if canonical_title is null then raise exception 'Unknown experiment'; end if;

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
    and exists (
      select 1 from public.classroom_members cm
      where cm.classroom_id = a.classroom_id and cm.student_id = current_user_id
    );

  return new_record_id;
end;
$$;

revoke all on function public.submit_experiment_result(uuid, text, integer, text) from public, anon;
grant execute on function public.submit_experiment_result(uuid, text, integer, text) to authenticated;

-- 4. Strip default broad grants from anon and authenticated across all public tables,
--    then grant only the minimum required operations and columns.
revoke all on all tables in schema public from public, anon, authenticated;

-- experiment_catalog: read-only catalog for anon and authenticated.
grant select on table public.experiment_catalog to anon, authenticated;

-- profiles: read-only + non-privileged profile detail updates (inserts via auth trigger only).
grant select on table public.profiles to authenticated;
grant update (
  full_name,
  grade_level,
  student_interests,
  teacher_title,
  teacher_subjects,
  teacher_credential_reference,
  admin_district,
  school_type,
  institution_registration_reference
) on table public.profiles to authenticated;

-- classrooms: teachers/schools create/delete and edit display fields only (not owner_id/school_name).
grant select, insert, delete on table public.classrooms to authenticated;
grant update (name, grade, subject) on table public.classrooms to authenticated;

-- Harden classrooms UPDATE policy so school_name cannot be reassigned across schools.
drop policy if exists "Class owners manage classrooms" on public.classrooms;
create policy "Class owners manage classrooms"
  on public.classrooms for update to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'school'
        and p.role_approved
        and p.school_name = classrooms.school_name
    )
  )
  with check (
    (
      owner_id = (select auth.uid())
      and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.role in ('teacher', 'school')
          and p.role_approved
          and p.school_name = classrooms.school_name
      )
    )
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'school'
        and p.role_approved
        and p.school_name = classrooms.school_name
        and exists (
          select 1 from public.profiles owner_p
          where owner_p.id = classrooms.owner_id
            and owner_p.school_name = classrooms.school_name
        )
    )
  );

-- classroom_members: select, insert, delete only (no update).
grant select, insert, delete on table public.classroom_members to authenticated;

-- classroom_invites & assignment_submissions: read-only (writes happen via SECURITY DEFINER triggers/RPCs).
grant select on table public.classroom_invites to authenticated;
grant select on table public.assignment_submissions to authenticated;

-- assignments: restrict INSERT/UPDATE columns so clients cannot spoof completed_count, assigned_count, or created_by.
grant select, delete on table public.assignments to authenticated;
grant insert (title, classroom_id, experiment_id, due_date, instructions, status, created_by)
  on table public.assignments to authenticated;
grant update (title, experiment_id, due_date, instructions, status)
  on table public.assignments to authenticated;

-- progress_records: inserts happen exclusively via submit_experiment_result(); staff may update only teacher_feedback.
grant select on table public.progress_records to authenticated;
grant update (teacher_feedback) on table public.progress_records to authenticated;
drop policy if exists "Students submit their own progress" on public.progress_records;

-- vr_devices: school administrators manage their own devices.
grant select, insert, update, delete on table public.vr_devices to authenticated;

-- 5. Lock down trigger functions from direct RPC execution.
revoke all on function public.protect_profile_privileges() from public, anon, authenticated;
do $$
begin
  revoke all on function public.rls_auto_enable() from public, anon, authenticated;
exception
  when insufficient_privilege or undefined_function then null;
end $$;

-- 6. Covering indexes on platform_admin_audit foreign keys.
create index if not exists platform_admin_audit_actor_id_idx
  on public.platform_admin_audit(actor_id);
create index if not exists platform_admin_audit_target_user_id_idx
  on public.platform_admin_audit(target_user_id);
