create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'student' check (role in ('student', 'teacher', 'school')),
  requested_role text not null default 'student' check (requested_role in ('student', 'teacher', 'school')),
  role_approved boolean not null default true,
  grade_level text not null default '',
  school_name text not null default '',
  total_xp integer not null default 0 check (total_xp >= 0),
  streak_days integer not null default 0 check (streak_days >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  grade text not null,
  subject text not null check (subject in ('physics', 'chemistry', 'biology')),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  school_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.classroom_members (
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (classroom_id, student_id)
);

create table if not exists public.classroom_invites (
  classroom_id uuid primary key references public.classrooms(id) on delete cascade,
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  experiment_id text not null,
  due_date date not null,
  status text not null default 'active' check (status in ('active', 'completed', 'overdue')),
  instructions text not null default '',
  assigned_count integer not null default 0 check (assigned_count >= 0),
  completed_count integer not null default 0 check (completed_count >= 0),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.progress_records (
  id uuid primary key default gen_random_uuid(),
  client_record_id uuid not null unique default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  experiment_id text not null,
  experiment_title text not null,
  subject text not null check (subject in ('physics', 'chemistry', 'biology')),
  completed_at date not null default current_date,
  score integer not null check (score between 0 and 100),
  observations text not null default '',
  teacher_feedback text,
  created_at timestamptz not null default now()
);

create table if not exists public.experiment_catalog (
  id text primary key,
  title text not null,
  subject text not null check (subject in ('physics', 'chemistry', 'biology')),
  xp_reward integer not null check (xp_reward between 0 and 1000)
);

insert into public.experiment_catalog (id, title, subject, xp_reward) values
  ('physics-ohms-law', 'Ohm''s Law & Circuit Analysis', 'physics', 150),
  ('physics-projectile', 'Kinematics & Projectile Motion', 'physics', 160),
  ('chemistry-titration', 'Acid-Base Titration (HCl & NaOH)', 'chemistry', 175),
  ('chemistry-reactions', 'Chemical Reactions & Stoichiometry', 'chemistry', 140),
  ('biology-microscope', 'Virtual Optical Microscope', 'biology', 150),
  ('biology-plant-cell', '3D Interactive Plant Cell Explorer', 'biology', 160),
  ('physics-optics-snell', 'Light Refraction & Snell''s Law', 'physics', 120),
  ('chemistry-electrolysis', 'Electrolysis of Water & Faraday Laws', 'chemistry', 180),
  ('biology-photosynthesis', 'Photosynthesis Rate & Light Intensity', 'biology', 140)
on conflict (id) do update
  set title = excluded.title, subject = excluded.subject, xp_reward = excluded.xp_reward;

alter table public.assignments
  add constraint assignments_experiment_id_fkey
  foreign key (experiment_id) references public.experiment_catalog(id);

create table if not exists public.assignment_submissions (
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  progress_record_id uuid not null references public.progress_records(id) on delete cascade,
  submitted_at timestamptz not null default now(),
  primary key (assignment_id, student_id)
);

create table if not exists public.vr_devices (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null,
  serial text not null,
  battery_pct integer not null default 100 check (battery_pct between 0 and 100),
  status text not null default 'available' check (status in ('available', 'in-use', 'charging', 'maintenance')),
  room text not null default '',
  assigned_student text,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists assignments_classroom_id_idx on public.assignments(classroom_id);
create index if not exists progress_student_id_idx on public.progress_records(student_id, completed_at desc);
create index if not exists classrooms_owner_id_idx on public.classrooms(owner_id);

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
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'student',
    requested,
    true,
    coalesce(new.raw_user_meta_data ->> 'grade_level', ''),
    coalesce(new.raw_user_meta_data ->> 'school_name', '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role
      or new.role_approved is distinct from old.role_approved)
      and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'Only an administrator can approve or change account roles';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_privileges_trigger on public.profiles;
create trigger protect_profile_privileges_trigger
  before update on public.profiles
  for each row execute procedure public.protect_profile_privileges();

create or replace function public.is_approved_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('teacher', 'school')
      and p.role_approved
  );
$$;

create or replace function public.can_access_school(target_school_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles viewer
    where viewer.id = auth.uid()
      and viewer.role in ('teacher', 'school')
      and viewer.role_approved
      and viewer.school_name = target_school_name
  );
$$;

create or replace function public.is_class_member(target_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.classroom_members cm
    where cm.classroom_id = target_class_id and cm.student_id = auth.uid()
  );
$$;

alter table public.profiles enable row level security;
alter table public.classrooms enable row level security;
alter table public.classroom_members enable row level security;
alter table public.classroom_invites enable row level security;
alter table public.assignments enable row level security;
alter table public.progress_records enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.vr_devices enable row level security;
alter table public.experiment_catalog enable row level security;

create policy "Profiles readable by self and same-school staff"
  on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.can_access_school(school_name)
  );
create policy "Users update their own non-privileged profile"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "Classrooms visible to owner and enrolled students"
  on public.classrooms for select to authenticated
  using (
    owner_id = auth.uid()
    or public.is_class_member(id)
    or exists (
      select 1 from public.profiles viewer
      where viewer.id = auth.uid() and viewer.role = 'school' and viewer.role_approved
        and viewer.school_name = classrooms.school_name
    )
  );
create policy "Approved teachers create classrooms"
  on public.classrooms for insert to authenticated
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'school') and p.role_approved
        and p.school_name = classrooms.school_name
    )
  );
create policy "Class owners manage classrooms"
  on public.classrooms for update to authenticated
  using (owner_id = auth.uid() or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'school' and p.role_approved
      and p.school_name = classrooms.school_name
  ));
create policy "Class owners delete classrooms"
  on public.classrooms for delete to authenticated
  using (owner_id = auth.uid() or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'school' and p.role_approved
      and p.school_name = classrooms.school_name
  ));

create policy "Members visible to class staff and self"
  on public.classroom_members for select to authenticated
  using (
    student_id = auth.uid()
    or exists (select 1 from public.classrooms c where c.id = classroom_id and c.owner_id = auth.uid())
    or exists (
      select 1 from public.classrooms c
      join public.profiles p on p.id = auth.uid()
      where c.id = classroom_id and p.role = 'school' and p.role_approved and p.school_name = c.school_name
    )
  );
create policy "Class owners manage memberships"
  on public.classroom_members for all to authenticated
  using (exists (select 1 from public.classrooms c where c.id = classroom_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.classrooms c where c.id = classroom_id and c.owner_id = auth.uid()));

create policy "Class owners can view invite codes"
  on public.classroom_invites for select to authenticated
  using (exists (
    select 1 from public.classrooms c
    where c.id = classroom_id and c.owner_id = auth.uid()
  ));

create or replace function public.create_classroom_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.classroom_invites (classroom_id, invite_code)
  values (new.id, upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 10)));
  return new;
end;
$$;

drop trigger if exists create_classroom_invite_trigger on public.classrooms;
create trigger create_classroom_invite_trigger
  after insert on public.classrooms
  for each row execute procedure public.create_classroom_invite();

create or replace function public.join_classroom_by_code(p_invite_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  target_class public.classrooms%rowtype;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (
    select 1 from public.profiles p where p.id = current_user_id and p.role = 'student' and p.role_approved
  ) then raise exception 'Only approved student accounts can join a classroom'; end if;

  select c.* into target_class
  from public.classroom_invites i
  join public.classrooms c on c.id = i.classroom_id
  where i.invite_code = upper(trim(p_invite_code));
  if target_class.id is null then raise exception 'Classroom invite code not found'; end if;

  insert into public.classroom_members (classroom_id, student_id)
  values (target_class.id, current_user_id)
  on conflict (classroom_id, student_id) do nothing;
  return target_class.name;
end;
$$;

create or replace function public.get_classroom_invite_code(p_classroom_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  code text;
begin
  if not exists (
    select 1 from public.classrooms c where c.id = p_classroom_id and c.owner_id = auth.uid()
  ) then raise exception 'Only the classroom owner can view its invite code'; end if;
  select i.invite_code into code from public.classroom_invites i where i.classroom_id = p_classroom_id;
  return code;
end;
$$;

revoke all on function public.join_classroom_by_code(text) from public, anon;
revoke all on function public.get_classroom_invite_code(uuid) from public, anon;
grant execute on function public.join_classroom_by_code(text) to authenticated;
grant execute on function public.get_classroom_invite_code(uuid) to authenticated;

create policy "Assignments visible to class members and staff"
  on public.assignments for select to authenticated
  using (
    created_by = auth.uid()
    or exists (
      select 1 from public.classroom_members cm
      where cm.classroom_id = assignments.classroom_id and cm.student_id = auth.uid()
    )
    or exists (
      select 1 from public.classrooms c
      join public.profiles p on p.id = auth.uid()
      where c.id = classroom_id and p.role = 'school' and p.role_approved and p.school_name = c.school_name
    )
  );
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

create policy "Progress visible to student and class staff"
  on public.progress_records for select to authenticated
  using (
    student_id = auth.uid()
    or exists (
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
create policy "Students submit their own progress"
  on public.progress_records for insert to authenticated
  with check (student_id = auth.uid());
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

create policy "Submission visible to owner or student"
  on public.assignment_submissions for select to authenticated
  using (
    student_id = auth.uid()
    or exists (
      select 1 from public.assignments a
      join public.classrooms c on c.id = a.classroom_id
      where a.id = assignment_id and c.owner_id = auth.uid()
    )
  );
create policy "Devices visible to their school owner"
  on public.vr_devices for select to authenticated
  using (owner_id = auth.uid());
create policy "School administrators manage devices"
  on public.vr_devices for all to authenticated
  using (
    owner_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'school' and p.role_approved)
  )
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'school' and p.role_approved)
  );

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
  current_user_id uuid := auth.uid();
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
    and a.status = 'active'
  on conflict (assignment_id, student_id) do nothing;

  update public.assignments a
  set completed_count = (
        select count(*) from public.assignment_submissions s where s.assignment_id = a.id
      ),
      status = case
        when a.assigned_count > 0
          and (select count(*) from public.assignment_submissions s where s.assignment_id = a.id) >= a.assigned_count
          then 'completed'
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

grant usage on schema public to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, grade_level) on public.profiles to authenticated;
grant select, insert, update, delete on public.classrooms to authenticated;
grant select, insert, delete on public.classroom_members to authenticated;
grant select on public.classroom_invites to authenticated;
grant select, insert on public.assignments to authenticated;
grant select, insert, update (teacher_feedback) on public.progress_records to authenticated;
grant select on public.assignment_submissions to authenticated;
grant select, insert, update, delete on public.vr_devices to authenticated;
