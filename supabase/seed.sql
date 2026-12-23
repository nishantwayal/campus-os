-- Campus OS Seed Data
-- Seeds roles, initial college (NMIET, Maharashtra, India), branches, semesters,
-- first-year divisions A-P, and a second sample college for multi-tenant isolation tests.

insert into public.roles (key, label, requires_approval) values
  ('student', 'Student', true),
  ('senior', 'Verified Senior', true),
  ('faculty', 'Faculty', true),
  ('class_representative', 'Class Representative', true),
  ('club_coordinator', 'Club Coordinator', true),
  ('canteen_owner', 'Canteen Owner', true),
  ('canteen_employee', 'Canteen Employee', true),
  ('delivery_employee', 'Delivery Employee', true),
  ('moderator', 'Moderator', true),
  ('hod', 'Head of Department', true),
  ('principal', 'Principal', true),
  ('super_admin', 'Super Admin', true)
on conflict (key) do nothing;

-- Initial Launch Institution: NMIET, Maharashtra, India
insert into public.colleges (id, name, short_name, slug, city, state, domain, attendance_threshold, is_active)
values (
  '11111111-1111-4111-8111-111111111111',
  'Nutan Maharashtra Institute of Engineering & Technology',
  'NMIET',
  'nmiet',
  'Talegaon Dabhade, Pune',
  'Maharashtra',
  'nmiet.edu.in',
  75.00,
  true
)
on conflict (slug) do nothing;

-- Second college for multi-college tenant isolation verification
insert into public.colleges (id, name, short_name, slug, city, state, domain, attendance_threshold, is_active)
values (
  '22222222-2222-4222-8222-222222222222',
  'Pune Institute of Engineering Demo',
  'PIED',
  'pied',
  'Pune',
  'Maharashtra',
  'pied.edu.in',
  75.00,
  true
)
on conflict (slug) do nothing;

-- NMIET Branches
insert into public.branches (id, college_id, code, name) values
  ('b1111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', 'FE', 'First Year Engineering (Common)'),
  ('b1111111-1111-4111-8111-111111111102', '11111111-1111-4111-8111-111111111111', 'COMP', 'Computer Engineering'),
  ('b1111111-1111-4111-8111-111111111103', '11111111-1111-4111-8111-111111111111', 'IT', 'Information Technology'),
  ('b1111111-1111-4111-8111-111111111104', '11111111-1111-4111-8111-111111111111', 'ENTC', 'Electronics & Telecommunication'),
  ('b1111111-1111-4111-8111-111111111105', '11111111-1111-4111-8111-111111111111', 'MECH', 'Mechanical Engineering')
on conflict (college_id, code) do nothing;

-- NMIET Semesters 1..8
insert into public.semesters (id, college_id, number, label) values
  ('c1111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111111', 1, 'Semester 1'),
  ('c1111111-1111-4111-8111-111111111102', '11111111-1111-4111-8111-111111111111', 2, 'Semester 2'),
  ('c1111111-1111-4111-8111-111111111103', '11111111-1111-4111-8111-111111111111', 3, 'Semester 3'),
  ('c1111111-1111-4111-8111-111111111104', '11111111-1111-4111-8111-111111111111', 4, 'Semester 4'),
  ('c1111111-1111-4111-8111-111111111105', '11111111-1111-4111-8111-111111111111', 5, 'Semester 5'),
  ('c1111111-1111-4111-8111-111111111106', '11111111-1111-4111-8111-111111111111', 6, 'Semester 6'),
  ('c1111111-1111-4111-8111-111111111107', '11111111-1111-4111-8111-111111111111', 7, 'Semester 7'),
  ('c1111111-1111-4111-8111-111111111108', '11111111-1111-4111-8111-111111111111', 8, 'Semester 8')
on conflict (college_id, number) do nothing;

-- NMIET First-Year Divisions A..P
insert into public.divisions (college_id, branch_id, semester_id, name)
select
  '11111111-1111-4111-8111-111111111111',
  'b1111111-1111-4111-8111-111111111101',
  'c1111111-1111-4111-8111-111111111101',
  div_name
from unnest(array['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P']) as div_name
on conflict (college_id, branch_id, semester_id, name) do nothing;

-- Approved Campus Delivery Locations for NMIET
insert into public.delivery_locations (college_id, building, floor, room, is_approved) values
  ('11111111-1111-4111-8111-111111111111', 'Main Academic Block', 'Ground Floor', 'Room 004', true),
  ('11111111-1111-4111-8111-111111111111', 'Main Academic Block', '1st Floor', 'Room 102', true),
  ('11111111-1111-4111-8111-111111111111', 'Main Academic Block', '2nd Floor', 'Computer Lab 201', true),
  ('11111111-1111-4111-8111-111111111111', 'Central Library Building', '1st Floor', 'Reading Hall', true),
  ('11111111-1111-4111-8111-111111111111', 'Workshop & Labs Block', 'Ground Floor', 'CAD Lab', true)
on conflict (college_id, building, floor, room) do nothing;
