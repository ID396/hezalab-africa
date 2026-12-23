-- Harden profile updates, add missing CRUD policies, optimize RLS initplans,
-- add covering FK indexes, lock down SECURITY DEFINER functions, and enrich admin review RPCs.

-- 1. Restrict public.profiles UPDATE to safe non-privileged columns only.
revoke update on table public.profiles from public, anon, authenticated;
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
      or (coalesce(trim(old.school_name), '') <> '' and new.school_name is distinct from old.school_name) then
      raise exception 'Only an administrator or server workflow can modify protected profile fields';
    end if;
  end if;
  return new;
end;
$$;

-- 2. Allow read-only access to experiment_catalog (removes rls_enabled_no_policy lint).
drop policy if exists "Experiment catalog readable by all" on public.experiment_catalog;
create policy "Experiment catalog readable by all"
  on public.experiment_catalog for select to anon, authenticated
  using (true);
grant select on public.experiment_catalog to anon, authenticated;

-- 3. Allow classroom owners to read enrolled student profiles and optimize profiles RLS policies.
create or replace function public.is_student_in_owned_classroom(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.classroom_members cm
    join public.classrooms c on c.id = cm.classroom_id
    where cm.student_id = target_student_id
      and c.owner_id = (select auth.uid())
  );
$$;

revoke all on function public.is_student_in_owned_classroom(uuid) from public, anon;
grant execute on function public.is_student_in_owned_classroom(uuid) to authenticated;

drop policy if exists "Profiles readable by self and same-school staff" on public.profiles;
create policy "Profiles readable by self and same-school staff"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.can_access_school(school_name)
    or public.is_student_in_owned_classroom(id)
  );

drop policy if exists "Users update their own non-privileged profile" on public.profiles;
create policy "Users update their own non-privileged profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- 4. Optimize classrooms RLS policies with (select auth.uid()).
drop policy if exists "Classrooms visible to owner and enrolled students" on public.classrooms;
create policy "Classrooms visible to owner and enrolled students"
  on public.classrooms for select to authenticated
  using (
    owner_id = (select auth.uid())
    or public.is_class_member(id)
    or exists (
      select 1 from public.profiles viewer
      where viewer.id = (select auth.uid())
        and viewer.role = 'school'
        and viewer.role_approved
        and viewer.school_name = classrooms.school_name
    )
  );

drop policy if exists "Approved teachers create classrooms" on public.classrooms;
create policy "Approved teachers create classrooms"
  on public.classrooms for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('teacher', 'school')
        and p.role_approved
        and p.school_name = classrooms.school_name
    )
  );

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
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'school'
        and p.role_approved
        and p.school_name = classrooms.school_name
    )
  );

drop policy if exists "Class owners delete classrooms" on public.classrooms;
create policy "Class owners delete classrooms"
  on public.classrooms for delete to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'school'
        and p.role_approved
        and p.school_name = classrooms.school_name
    )
  );

-- 5. Consolidate classroom_members policies (single SELECT policy + student self-leave DELETE).
drop policy if exists "Members visible to class staff and self" on public.classroom_members;
drop policy if exists "Class owners manage memberships" on public.classroom_members;

create policy "Members visible to class staff and self"
  on public.classroom_members for select to authenticated
  using (
    student_id = (select auth.uid())
    or exists (
      select 1 from public.classrooms c
      where c.id = classroom_id and c.owner_id = (select auth.uid())
    )
    or exists (
      select 1 from public.classrooms c
      join public.profiles p on p.id = (select auth.uid())
      where c.id = classroom_id
        and p.role = 'school'
        and p.role_approved
        and p.school_name = c.school_name
    )
  );

create policy "Class owners add memberships"
  on public.classroom_members for insert to authenticated
  with check (
    exists (
      select 1 from public.classrooms c
      where c.id = classroom_id and c.owner_id = (select auth.uid())
    )
  );

create policy "Students leave or owners remove memberships"
  on public.classroom_members for delete to authenticated
  using (
    student_id = (select auth.uid())
    or exists (
      select 1 from public.classrooms c
      where c.id = classroom_id and c.owner_id = (select auth.uid())
    )
  );

-- Keep active assignment assigned_count synchronized when students join or leave.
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
  select count(*) into member_total
  from public.classroom_members
  where classroom_id = target_class_id;

  update public.assignments a
  set assigned_count = member_total,
      status = case
        when member_total > 0 and a.completed_count >= member_total then 'completed'
        when a.status = 'completed' and a.completed_count < member_total then 'active'
        else a.status
      end
  where a.classroom_id = target_class_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists sync_classroom_assignment_counts_trigger on public.classroom_members;
create trigger sync_classroom_assignment_counts_trigger
  after insert or delete on public.classroom_members
  for each row execute procedure public.sync_classroom_assignment_counts();

-- 6. Optimize classroom_invites policy.
drop policy if exists "Class owners can view invite codes" on public.classroom_invites;
create policy "Class owners can view invite codes"
  on public.classroom_invites for select to authenticated
  using (
    exists (
      select 1 from public.classrooms c
      where c.id = classroom_id and c.owner_id = (select auth.uid())
    )
  );

-- 7. Add UPDATE and DELETE policies on assignments + optimize SELECT and INSERT.
grant update (title, experiment_id, due_date, instructions, status, assigned_count)
  on table public.assignments to authenticated;
grant delete on table public.assignments to authenticated;

drop policy if exists "Assignments visible to class members and staff" on public.assignments;
create policy "Assignments visible to class members and staff"
  on public.assignments for select to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.classroom_members cm
      where cm.classroom_id = assignments.classroom_id and cm.student_id = (select auth.uid())
    )
    or exists (
      select 1 from public.classrooms c
      join public.profiles p on p.id = (select auth.uid())
      where c.id = classroom_id
        and p.role = 'school'
        and p.role_approved
        and p.school_name = c.school_name
    )
  );

drop policy if exists "Approved class teachers create assignments" on public.assignments;
create policy "Approved class teachers create assignments"
  on public.assignments for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.classrooms c
      where c.id = classroom_id and c.owner_id = (select auth.uid())
    )
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('teacher', 'school')
        and p.role_approved
    )
  );

drop policy if exists "Class owners update assignments" on public.assignments;
create policy "Class owners update assignments"
  on public.assignments for update to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.classrooms c
      where c.id = classroom_id and c.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.classrooms c
      where c.id = classroom_id and c.owner_id = (select auth.uid())
    )
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('teacher', 'school')
        and p.role_approved
    )
  );

drop policy if exists "Class owners delete assignments" on public.assignments;
create policy "Class owners delete assignments"
  on public.assignments for delete to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.classrooms c
      where c.id = classroom_id and c.owner_id = (select auth.uid())
    )
  );

-- 8. Optimize progress_records and assignment_submissions policies.
drop policy if exists "Progress visible to student and class staff" on public.progress_records;
create policy "Progress visible to student and class staff"
  on public.progress_records for select to authenticated
  using (
    student_id = (select auth.uid())
    or exists (
      select 1 from public.classroom_members cm
      join public.classrooms c on c.id = cm.classroom_id
      where cm.student_id = progress_records.student_id and c.owner_id = (select auth.uid())
    )
    or exists (
      select 1 from public.profiles learner
      where learner.id = progress_records.student_id
        and public.can_access_school(learner.school_name)
    )
  );

drop policy if exists "Students submit their own progress" on public.progress_records;
create policy "Students submit their own progress"
  on public.progress_records for insert to authenticated
  with check (student_id = (select auth.uid()));

drop policy if exists "Class staff update student feedback" on public.progress_records;
create policy "Class staff update student feedback"
  on public.progress_records for update to authenticated
  using (
    exists (
      select 1 from public.classroom_members cm
      join public.classrooms c on c.id = cm.classroom_id
      where cm.student_id = progress_records.student_id and c.owner_id = (select auth.uid())
    )
    or exists (
      select 1 from public.profiles learner
      where learner.id = progress_records.student_id
        and public.can_access_school(learner.school_name)
    )
  )
  with check (
    exists (
      select 1 from public.classroom_members cm
      join public.classrooms c on c.id = cm.classroom_id
      where cm.student_id = progress_records.student_id and c.owner_id = (select auth.uid())
    )
    or exists (
      select 1 from public.profiles learner
      where learner.id = progress_records.student_id
        and public.can_access_school(learner.school_name)
    )
  );

drop policy if exists "Submission visible to owner or student" on public.assignment_submissions;
create policy "Submission visible to owner or student"
  on public.assignment_submissions for select to authenticated
  using (
    student_id = (select auth.uid())
    or exists (
      select 1 from public.assignments a
      join public.classrooms c on c.id = a.classroom_id
      where a.id = assignment_id and c.owner_id = (select auth.uid())
    )
  );

-- 9. Consolidate vr_devices policies (single SELECT policy + explicit write policies).
drop policy if exists "Devices visible to their school owner" on public.vr_devices;
drop policy if exists "School administrators manage devices" on public.vr_devices;

create policy "Devices visible to their school owner"
  on public.vr_devices for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "School administrators insert devices"
  on public.vr_devices for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'school' and p.role_approved
    )
  );

create policy "School administrators update devices"
  on public.vr_devices for update to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'school' and p.role_approved
    )
  )
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'school' and p.role_approved
    )
  );

create policy "School administrators delete devices"
  on public.vr_devices for delete to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'school' and p.role_approved
    )
  );

-- 10. Covering indexes for unindexed foreign keys.
create index if not exists assignment_submissions_progress_record_id_idx
  on public.assignment_submissions(progress_record_id);
create index if not exists assignment_submissions_student_id_idx
  on public.assignment_submissions(student_id);
create index if not exists assignments_created_by_idx
  on public.assignments(created_by);
create index if not exists assignments_experiment_id_idx
  on public.assignments(experiment_id);
create index if not exists classroom_members_student_id_idx
  on public.classroom_members(student_id);
create index if not exists vr_devices_owner_id_idx
  on public.vr_devices(owner_id);

-- 11. Lock down trigger/internal SECURITY DEFINER functions from public/anon execution.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.create_classroom_invite() from public, anon, authenticated;
revoke all on function public.sync_classroom_assignment_counts() from public, anon, authenticated;
revoke all on function public.can_access_school(text) from public, anon;
grant execute on function public.can_access_school(text) to authenticated;
revoke all on function public.is_approved_staff() from public, anon;
grant execute on function public.is_approved_staff() to authenticated;
revoke all on function public.is_class_member(uuid) from public, anon;
grant execute on function public.is_class_member(uuid) to authenticated;

-- 12. Enrich admin staff request listing and add audit log reader.
drop function if exists public.list_pending_staff_requests();
create function public.list_pending_staff_requests()
returns table (
  user_id uuid,
  email text,
  full_name text,
  requested_role text,
  grade_level text,
  school_name text,
  teacher_title text,
  teacher_subjects text[],
  teacher_credential_reference text,
  admin_district text,
  school_type text,
  institution_registration_reference text,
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
  select
    p.id,
    u.email::text,
    p.full_name,
    p.requested_role,
    p.grade_level,
    p.school_name,
    p.teacher_title,
    p.teacher_subjects,
    p.teacher_credential_reference,
    p.admin_district,
    p.school_type,
    p.institution_registration_reference,
    p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.role = 'student'
    and p.requested_role in ('teacher', 'school')
  order by p.created_at;
end;
$$;

revoke all on function public.list_pending_staff_requests() from public, anon;
grant execute on function public.list_pending_staff_requests() to authenticated;

create or replace function public.list_admin_audit_log()
returns table (
  id bigint,
  target_user_id uuid,
  target_name text,
  target_email text,
  requested_role text,
  decision text,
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
  select
    a.id,
    a.target_user_id,
    coalesce(p.full_name, '')::text,
    coalesce(u.email, '')::text,
    a.requested_role,
    a.decision,
    a.created_at
  from public.platform_admin_audit a
  left join public.profiles p on p.id = a.target_user_id
  left join auth.users u on u.id = a.target_user_id
  order by a.created_at desc
  limit 25;
end;
$$;

revoke all on function public.list_admin_audit_log() from public, anon;
grant execute on function public.list_admin_audit_log() to authenticated;
