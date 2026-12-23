alter table public.profiles
  add column if not exists student_interests text[] not null default '{}',
  add column if not exists teacher_title text not null default '',
  add column if not exists teacher_subjects text[] not null default '{}',
  add column if not exists teacher_credential_reference text not null default '',
  add column if not exists admin_district text not null default '',
  add column if not exists school_type text not null default '',
  add column if not exists institution_registration_reference text not null default '';

alter table public.profiles
  add constraint profiles_student_interests_valid
    check (student_interests <@ array['physics', 'chemistry', 'biology']::text[]),
  add constraint profiles_teacher_subjects_valid
    check (teacher_subjects <@ array['physics', 'chemistry', 'biology']::text[]),
  add constraint profiles_school_type_valid
    check (school_type in ('', 'primary', 'secondary', 'combined', 'technical', 'other'));

grant update (
  student_interests,
  teacher_title,
  teacher_subjects,
  teacher_credential_reference,
  admin_district,
  school_type,
  institution_registration_reference
) on public.profiles to authenticated;
