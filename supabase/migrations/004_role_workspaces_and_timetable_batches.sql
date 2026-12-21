-- Add the principal workspace role and support separate lab/tutorial batches.
alter table public.roles
  drop constraint if exists roles_key_check;

alter table public.roles
  add constraint roles_key_check check (key in (
    'student', 'senior', 'faculty', 'class_representative',
    'club_coordinator', 'canteen_owner', 'canteen_employee',
    'delivery_employee', 'moderator', 'principal', 'super_admin'
  ));

insert into public.roles (key, label, requires_approval)
values ('principal', 'Principal', true)
on conflict (key) do nothing;

alter table public.timetable_entries
  add column if not exists batch integer
  check (batch between 1 and 3);
