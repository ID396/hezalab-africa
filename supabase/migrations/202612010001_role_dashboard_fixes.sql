-- Allow approved school administrators to publish assignments in owned classrooms.
drop policy if exists "Approved class teachers create assignments" on public.assignments;
create policy "Approved class teachers create assignments"
  on public.assignments for insert to authenticated
  with check (
    created_by = auth.uid()
    and exists (select 1 from public.classrooms c where c.id = classroom_id and c.owner_id = auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('teacher', 'school')
        and p.role_approved
    )
  );

-- Allow class teachers and same-school administrators to save student feedback.
drop policy if exists "Class staff update student feedback" on public.progress_records;
create policy "Class staff update student feedback"
  on public.progress_records for update to authenticated
  using (
    exists (
      select 1 from public.classroom_members cm
      join public.classrooms c on c.id = cm.classroom_id
      where cm.student_id = progress_records.student_id and c.owner_id = auth.uid()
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
      where cm.student_id = progress_records.student_id and c.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.profiles learner
      where learner.id = progress_records.student_id
        and public.can_access_school(learner.school_name)
    )
  );

grant update (teacher_feedback) on public.progress_records to authenticated;
