-- Campus OS — Initial Multi-College PostgreSQL Schema
-- Run via Supabase CLI (`supabase db push`) or Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- ============================================================
-- 1. IDENTITY, COLLEGES & ACADEMIC STRUCTURE
-- ============================================================

create table if not exists public.colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text not null,
  slug text not null unique,
  city text not null,
  state text not null,
  domain text,
  attendance_threshold numeric(5,2) not null default 75.00 check (attendance_threshold between 50 and 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  avatar_url text,
  bio text,
  enrollment_no text,
  graduation_year int,
  active_college_id uuid references public.colleges(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  code text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (college_id, code)
);

create table if not exists public.semesters (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  number int not null check (number between 1 and 12),
  label text not null,
  unique (college_id, number)
);

create table if not exists public.divisions (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  name text not null,
  unique (college_id, branch_id, semester_id, name)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  code text not null,
  name text not null,
  credits int not null default 3 check (credits > 0),
  department text not null,
  unique (college_id, branch_id, semester_id, code)
);

create table if not exists public.college_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  semester_id uuid references public.semesters(id) on delete set null,
  division_id uuid references public.divisions(id) on delete set null,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'verification_pending', 'verified', 'rejected', 'suspended')),
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, college_id)
);

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key in (
    'student', 'senior', 'faculty', 'class_representative',
    'club_coordinator', 'canteen_owner', 'canteen_employee',
    'delivery_employee', 'moderator', 'super_admin'
  )),
  label text not null,
  requires_approval boolean not null default true
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  college_id uuid references public.colleges(id) on delete cascade,
  role_key text not null references public.roles(key) on delete cascade,
  granted_by uuid references public.profiles(id) on delete set null,
  granted_at timestamptz not null default now(),
  unique (user_id, college_id, role_key)
);

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  semester_id uuid references public.semesters(id) on delete set null,
  division_id uuid references public.divisions(id) on delete set null,
  requested_role text not null references public.roles(key),
  document_ref text not null,
  status text not null default 'verification_pending'
    check (status in ('verification_pending', 'verified', 'rejected')),
  review_notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 2. ACADEMICS: ATTENDANCE, ASSIGNMENTS, RESOURCES, TIMETABLE
-- ============================================================

create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  division_id uuid references public.divisions(id) on delete set null,
  session_date date not null,
  slot_label text not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  source text not null default 'student_maintained'
    check (source in ('student_maintained', 'faculty_verified')),
  created_at timestamptz not null default now()
);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  session_id uuid references public.attendance_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  session_date date not null,
  slot_label text not null,
  status text not null check (status in ('present', 'absent')),
  source text not null default 'student_maintained'
    check (source in ('student_maintained', 'faculty_verified')),
  audit_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  division_id uuid references public.divisions(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  source_type text not null check (source_type in ('faculty_posted', 'student_shared')),
  title text not null,
  description text not null,
  deadline timestamptz not null,
  max_marks int,
  created_at timestamptz not null default now()
);

create table if not exists public.assignment_attachments (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  notes text,
  status text not null default 'submitted'
    check (status in ('pending', 'submitted', 'reviewed', 'returned', 'overdue')),
  submitted_at timestamptz not null default now(),
  unique (assignment_id, student_id)
);

create table if not exists public.submission_reviews (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  submission_id uuid not null references public.assignment_submissions(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('reviewed', 'returned')),
  feedback text not null,
  marks_awarded int,
  reviewed_at timestamptz not null default now()
);

create table if not exists public.academic_resources (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  resource_type text not null check (resource_type in (
    'pdf_notes', 'handwritten_notes', 'pyq', 'sample_paper',
    'solved_assignment', 'practical_file', 'lab_manual', 'study_guide'
  )),
  title text not null,
  description text,
  academic_year text not null,
  storage_path text not null,
  file_name text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  downloads int not null default 0,
  helpful_votes int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.resource_ratings (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  resource_id uuid not null references public.academic_resources(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  helpful boolean not null default true,
  created_at timestamptz not null default now(),
  unique (resource_id, user_id)
);

create table if not exists public.resource_requests (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  resource_type text not null,
  title text not null,
  upvotes int not null default 1,
  status text not null default 'open' check (status in ('open', 'fulfilled')),
  created_at timestamptz not null default now()
);

create table if not exists public.timetables (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  division_id uuid not null references public.divisions(id) on delete cascade,
  academic_term text not null,
  is_verified_official boolean not null default false,
  source_reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  timetable_id uuid not null references public.timetables(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  day_of_week text not null check (day_of_week in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat')),
  start_time time not null,
  end_time time not null,
  faculty_name text,
  classroom text,
  session_type text not null check (session_type in ('Lecture', 'Lab', 'Tutorial', 'Break')),
  check (end_time > start_time)
);

create table if not exists public.academic_announcements (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  is_official boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 3. SHARESPACE
-- ============================================================

create table if not exists public.resource_listings (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null,
  mode text not null check (mode in ('free', 'borrow', 'rent', 'sell', 'wanted')),
  item_condition text not null check (item_condition in ('New', 'Like New', 'Good', 'Fair')),
  price_inr numeric(10,2) not null default 0 check (price_inr >= 0),
  rent_period text check (rent_period in ('day', 'week', 'semester')),
  is_available boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.listing_images (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  listing_id uuid not null references public.resource_listings(id) on delete cascade,
  storage_path text not null,
  sort_order int not null default 0
);

create table if not exists public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  listing_id uuid not null references public.resource_listings(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  request_type text not null check (request_type in ('borrow', 'rent', 'purchase', 'offer')),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'picked_up', 'returned', 'completed')),
  pickup_note text,
  return_due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  booking_id uuid not null references public.booking_requests(id) on delete cascade,
  amount_inr numeric(10,2) not null default 0,
  payment_status text not null default 'not_required'
    check (payment_status in ('not_required', 'pending_settlement', 'settled_offline', 'paid_online')),
  provider_reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.resource_reviews (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  listing_id uuid not null references public.resource_listings(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_listings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.resource_listings(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- ============================================================
-- 4. COMMUNITY & MESSAGING
-- ============================================================

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  name text not null,
  description text,
  group_type text not null check (group_type in ('branch', 'semester', 'interest', 'study', 'hackathon')),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  group_id uuid references public.groups(id) on delete set null,
  author_id uuid not null references public.profiles(id) on delete cascade,
  is_anonymous boolean not null default false,
  title text not null,
  content text not null,
  tags text[] not null default '{}',
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  reaction_type text not null default 'like',
  primary key (post_id, user_id, reaction_type)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  topic text,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'resource', 'listing', 'user', 'order')),
  target_id uuid not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed', 'actioned')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 5. FOOD EXPRESS
-- ============================================================

create table if not exists public.canteen_partners (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  is_approved boolean not null default false,
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.canteen_staff (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  canteen_id uuid not null references public.canteen_partners(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  staff_role text not null check (staff_role in ('canteen_employee', 'delivery_employee')),
  is_active boolean not null default true,
  unique (canteen_id, user_id)
);

create table if not exists public.food_categories (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  canteen_id uuid not null references public.canteen_partners(id) on delete cascade,
  name text not null,
  sort_order int not null default 0
);

create table if not exists public.food_items (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  canteen_id uuid not null references public.canteen_partners(id) on delete cascade,
  category_id uuid references public.food_categories(id) on delete set null,
  name text not null,
  description text,
  price_inr numeric(10,2) not null check (price_inr > 0),
  is_veg boolean not null default true,
  is_available boolean not null default true,
  prep_minutes int not null default 12 check (prep_minutes > 0),
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.menu_schedules (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  canteen_id uuid not null references public.canteen_partners(id) on delete cascade,
  label text not null,
  opens_at time not null,
  closes_at time not null
);

create table if not exists public.delivery_locations (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  building text not null,
  floor text not null,
  room text not null,
  is_approved boolean not null default true,
  unique (college_id, building, floor, room)
);

create table if not exists public.delivery_slots (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  canteen_id uuid not null references public.canteen_partners(id) on delete cascade,
  slot_label text not null,
  max_capacity int not null check (max_capacity > 0),
  current_orders int not null default 0 check (current_orders >= 0)
);

create table if not exists public.food_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  college_id uuid not null references public.colleges(id) on delete cascade,
  canteen_id uuid not null references public.canteen_partners(id) on delete restrict,
  student_id uuid not null references public.profiles(id) on delete restrict,
  slot_id uuid references public.delivery_slots(id) on delete set null,
  delivery_building text not null,
  delivery_floor text not null,
  delivery_room text not null,
  delivery_instructions text,
  order_type text not null check (order_type in ('immediate', 'scheduled')),
  delivery_pin_hash text not null,
  total_inr numeric(10,2) not null check (total_inr > 0),
  status text not null default 'placed' check (status in (
    'placed', 'accepted', 'rejected', 'preparing', 'ready', 'assigned',
    'picked_up', 'out_for_delivery', 'delivered', 'cancelled',
    'delivery_failed', 'refund_pending', 'refunded'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  order_id uuid not null references public.food_orders(id) on delete cascade,
  food_item_id uuid not null references public.food_items(id) on delete restrict,
  item_name text not null,
  quantity int not null check (quantity > 0),
  unit_price_inr numeric(10,2) not null check (unit_price_inr > 0)
);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  order_id uuid not null references public.food_orders(id) on delete cascade,
  previous_status text,
  new_status text not null,
  changed_by uuid not null references public.profiles(id) on delete restrict,
  note text,
  changed_at timestamptz not null default now()
);

create table if not exists public.delivery_assignments (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  order_id uuid not null unique references public.food_orders(id) on delete cascade,
  delivery_employee_id uuid not null references public.profiles(id) on delete restrict,
  assigned_by uuid not null references public.profiles(id) on delete restrict,
  pin_verified_at timestamptz,
  failure_reason text,
  assigned_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  order_id uuid not null references public.food_orders(id) on delete cascade,
  payment_method text not null check (payment_method in ('cash_on_delivery', 'upi_on_delivery', 'online_gateway')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'pending_verification', 'collected', 'paid_verified', 'refunded')),
  amount_inr numeric(10,2) not null check (amount_inr > 0),
  gateway_order_id text,
  gateway_payment_id text,
  verified_server_side boolean not null default false,
  collected_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  payment_id uuid not null references public.payments(id) on delete cascade,
  amount_inr numeric(10,2) not null check (amount_inr > 0),
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  created_at timestamptz not null default now()
);

create table if not exists public.food_reviews (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  order_id uuid not null references public.food_orders(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 6. EVENTS, CLUBS, OPPORTUNITIES, HELPDESK, ADMIN & AUDIT
-- ============================================================

create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  name text not null,
  category text not null,
  description text,
  coordinator_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.club_members (
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  title text not null,
  description text,
  venue text not null,
  starts_at timestamptz not null,
  capacity int not null default 100,
  certificate_available boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.event_registrations (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  attended boolean not null default false,
  registered_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  title text not null,
  organization text not null,
  opportunity_type text not null check (opportunity_type in (
    'Internship', 'Placement', 'Hackathon', 'Competition', 'Scholarship', 'Workshop'
  )),
  location text not null,
  deadline date not null,
  apply_url text not null,
  published_by uuid not null references public.profiles(id) on delete restrict,
  is_verified boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_opportunities (
  user_id uuid not null references public.profiles(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null unique,
  college_id uuid not null references public.colleges(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  category text not null,
  title text not null,
  description text not null,
  location text not null,
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High')),
  status text not null default 'Open' check (status in ('Open', 'Assigned', 'In Progress', 'Resolved', 'Closed')),
  assigned_department text not null default 'Campus Operations',
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticket_updates (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null,
  title text not null,
  body text not null,
  route text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  college_id uuid references public.colleges(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text not null,
  details text,
  created_at timestamptz not null default now()
);

create table if not exists public.system_settings (
  id uuid primary key default gen_random_uuid(),
  college_id uuid references public.colleges(id) on delete cascade,
  setting_key text not null,
  setting_value jsonb not null,
  updated_at timestamptz not null default now(),
  unique (college_id, setting_key)
);

-- ============================================================
-- 7. INDEXES FOR PERFORMANCE & TENANT QUERIES
-- ============================================================

create index if not exists idx_memberships_college_user on public.college_memberships(college_id, user_id);
create index if not exists idx_user_roles_user_college on public.user_roles(user_id, college_id);
create index if not exists idx_attendance_user_subject on public.attendance_records(college_id, user_id, subject_id);
create index if not exists idx_assignments_scope on public.assignments(college_id, branch_id, semester_id, subject_id);
create index if not exists idx_resources_scope on public.academic_resources(college_id, branch_id, semester_id, subject_id);
create index if not exists idx_listings_college_mode on public.resource_listings(college_id, mode, is_available);
create index if not exists idx_posts_college_created on public.posts(college_id, created_at desc);
create index if not exists idx_food_orders_college_status on public.food_orders(college_id, status, created_at desc);
create index if not exists idx_food_orders_student on public.food_orders(student_id, created_at desc);
create index if not exists idx_tickets_college_status on public.support_tickets(college_id, status);
create index if not exists idx_notifications_user_unread on public.notifications(user_id, is_read, created_at desc);
create index if not exists idx_audit_logs_college_created on public.audit_logs(college_id, created_at desc);
