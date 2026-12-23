-- Derive assignment progress totals from classroom membership, not client input.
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

  return new;
end;
$$;

revoke all on function public.set_assignment_assigned_count() from public, anon, authenticated;

drop trigger if exists set_assignment_assigned_count_trigger on public.assignments;
create trigger set_assignment_assigned_count_trigger
  before insert or update of classroom_id on public.assignments
  for each row execute procedure public.set_assignment_assigned_count();

revoke update (assigned_count) on table public.assignments from authenticated;
