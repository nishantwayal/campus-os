-- 008_student_roster_and_batches.sql
-- Reusable schema for NMIET (and future colleges) student rosters and faculty directory.
-- Includes automatic batch derivation based on roll number:
--   Batch 1: roll 1..25
--   Batch 2: roll 26..50
--   Batch 3: roll 51+
--
-- NOTE: Do NOT commit raw student PII or faculty personal phone numbers to git.
--       Populate these tables directly in Supabase via private import SQL.

create table if not exists public.student_roster (
  id uuid primary key default gen_random_uuid(),
  college_id text not null,
  academic_year text not null,
  year_level text not null,
  division text not null,
  branch_group text not null,
  roll_no text not null,
  roll_number integer not null check (roll_number > 0),
  batch integer not null check (batch in (1, 2, 3)),
  prn text not null,
  full_name text not null,
  course_name text not null,
  created_at timestamptz not null default now(),
  unique (college_id, academic_year, prn),
  unique (college_id, academic_year, roll_no)
);

create table if not exists public.faculty_directory (
  id uuid primary key default gen_random_uuid(),
  college_id text not null,
  academic_year text not null,
  year_level text not null,
  role_title text not null,
  division text,
  branch_group text,
  full_name text not null,
  contact_phone text,
  created_at timestamptz not null default now(),
  unique (college_id, academic_year, year_level, role_title, division, full_name)
);

create or replace function public.derive_batch_from_roll_number(p_roll_number integer)
returns integer
language sql
immutable
as $$
  select case
    when p_roll_number between 1 and 25 then 1
    when p_roll_number between 26 and 50 then 2
    when p_roll_number >= 51 then 3
    else null
  end;
$$;

alter table public.student_roster enable row level security;
alter table public.faculty_directory enable row level security;

drop policy if exists "Authenticated users can view student roster" on public.student_roster;
create policy "Authenticated users can view student roster"
  on public.student_roster for select
  to authenticated using (true);

drop policy if exists "Authenticated users can view faculty directory" on public.faculty_directory;
create policy "Authenticated users can view faculty directory"
  on public.faculty_directory for select
  to authenticated using (true);

create index if not exists idx_student_roster_div_batch
  on public.student_roster (college_id, academic_year, year_level, division, batch);

create index if not exists idx_faculty_directory_div
  on public.faculty_directory (college_id, academic_year, year_level, division);
