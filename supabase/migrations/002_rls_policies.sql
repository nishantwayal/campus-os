-- Campus OS — Row Level Security (RLS) & Tenant Isolation Policies
-- Enforces strict college_id isolation, verified membership checks, and role-based access control.

-- Helper functions (SECURITY DEFINER so policies avoid recursive lookups)
create or replace function public.is_verified_college_member(target_college_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.college_memberships m
    where m.user_id = auth.uid()
      and m.college_id = target_college_id
      and m.verification_status = 'verified'
  );
$$;

create or replace function public.has_college_role(target_college_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = auth.uid()
      and (ur.college_id = target_college_id or ur.role_key = 'super_admin')
      and ur.role_key = any(allowed_roles)
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = auth.uid()
      and ur.role_key = 'super_admin'
  );
$$;

-- Enable RLS across all tables
alter table public.colleges enable row level security;
alter table public.profiles enable row level security;
alter table public.branches enable row level security;
alter table public.semesters enable row level security;
alter table public.divisions enable row level security;
alter table public.subjects enable row level security;
alter table public.college_memberships enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;
alter table public.verification_requests enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_attachments enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.submission_reviews enable row level security;
alter table public.academic_resources enable row level security;
alter table public.resource_ratings enable row level security;
alter table public.resource_requests enable row level security;
alter table public.timetables enable row level security;
alter table public.timetable_entries enable row level security;
alter table public.academic_announcements enable row level security;
alter table public.resource_listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.booking_requests enable row level security;
alter table public.transactions enable row level security;
alter table public.resource_reviews enable row level security;
alter table public.saved_listings enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.canteen_partners enable row level security;
alter table public.canteen_staff enable row level security;
alter table public.food_categories enable row level security;
alter table public.food_items enable row level security;
alter table public.menu_schedules enable row level security;
alter table public.delivery_locations enable row level security;
alter table public.delivery_slots enable row level security;
alter table public.food_orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.delivery_assignments enable row level security;
alter table public.payments enable row level security;
alter table public.payment_refunds enable row level security;
alter table public.food_reviews enable row level security;
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.opportunities enable row level security;
alter table public.saved_opportunities enable row level security;
alter table public.support_tickets enable row level security;
alter table public.ticket_updates enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.system_settings enable row level security;

-- COLLEGES & STRUCTURE
create policy "colleges_select_active" on public.colleges
  for select using (is_active = true or public.is_super_admin());

create policy "colleges_admin_write" on public.colleges
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy "academic_structure_read" on public.branches
  for select using (auth.role() = 'authenticated');
create policy "academic_structure_admin_branches" on public.branches
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy "semesters_read" on public.semesters
  for select using (auth.role() = 'authenticated');
create policy "semesters_admin" on public.semesters
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy "divisions_read" on public.divisions
  for select using (auth.role() = 'authenticated');
create policy "divisions_admin" on public.divisions
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy "subjects_read" on public.subjects
  for select using (auth.role() = 'authenticated');
create policy "subjects_admin" on public.subjects
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- PROFILES & MEMBERSHIPS
create policy "profiles_own_or_same_verified_college" on public.profiles
  for select using (
    id = auth.uid()
    or public.is_super_admin()
    or (active_college_id is not null and public.is_verified_college_member(active_college_id))
  );

create policy "profiles_insert_own" on public.profiles
  for insert with check (id = auth.uid());

create policy "profiles_update_own" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy "memberships_select" on public.college_memberships
  for select using (
    user_id = auth.uid()
    or public.is_super_admin()
    or public.has_college_role(college_id, array['moderator', 'super_admin'])
  );

-- Users can create an unverified/pending membership for themselves, never verified directly.
create policy "memberships_insert_unverified" on public.college_memberships
  for insert with check (
    user_id = auth.uid()
    and verification_status in ('unverified', 'verification_pending')
  );

create policy "memberships_admin_approve" on public.college_memberships
  for update using (
    public.is_super_admin()
    or public.has_college_role(college_id, array['moderator'])
  );

-- ROLES & USER ROLES (Never allow user self-assignment of privileged roles)
create policy "roles_read" on public.roles for select using (true);

create policy "user_roles_read" on public.user_roles
  for select using (
    user_id = auth.uid()
    or public.is_super_admin()
    or public.has_college_role(college_id, array['moderator'])
  );

create policy "user_roles_admin_manage" on public.user_roles
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy "verification_requests_own_or_reviewer" on public.verification_requests
  for select using (
    user_id = auth.uid()
    or public.is_super_admin()
    or public.has_college_role(college_id, array['moderator'])
  );

create policy "verification_requests_insert_own" on public.verification_requests
  for insert with check (user_id = auth.uid() and status = 'verification_pending');

create policy "verification_requests_review_admin" on public.verification_requests
  for update using (
    public.is_super_admin()
    or public.has_college_role(college_id, array['moderator'])
  );

-- ATTENDANCE (Strictly private to student or faculty/admin)
create policy "attendance_records_own_or_faculty" on public.attendance_records
  for select using (
    (user_id = auth.uid() and public.is_verified_college_member(college_id))
    or public.has_college_role(college_id, array['faculty', 'super_admin'])
  );

create policy "attendance_records_student_maintain" on public.attendance_records
  for insert with check (
    user_id = auth.uid()
    and public.is_verified_college_member(college_id)
    and source = 'student_maintained'
  );

create policy "attendance_records_student_update" on public.attendance_records
  for update using (
    user_id = auth.uid()
    and source = 'student_maintained'
  );

-- ASSIGNMENTS & SUBMISSIONS
create policy "assignments_college_read" on public.assignments
  for select using (public.is_verified_college_member(college_id));

-- Students can only insert student_shared; only faculty can insert faculty_posted
create policy "assignments_insert_role_enforced" on public.assignments
  for insert with check (
    author_id = auth.uid()
    and public.is_verified_college_member(college_id)
    and (
      source_type = 'student_shared'
      or (source_type = 'faculty_posted' and public.has_college_role(college_id, array['faculty', 'super_admin']))
    )
  );

create policy "submissions_select_own_or_faculty" on public.assignment_submissions
  for select using (
    student_id = auth.uid()
    or public.has_college_role(college_id, array['faculty', 'super_admin'])
  );

create policy "submissions_insert_own" on public.assignment_submissions
  for insert with check (
    student_id = auth.uid()
    and public.is_verified_college_member(college_id)
  );

create policy "submission_reviews_read" on public.submission_reviews
  for select using (
    exists (
      select 1 from public.assignment_submissions s
      where s.id = submission_id and s.student_id = auth.uid()
    )
    or public.has_college_role(college_id, array['faculty', 'super_admin'])
  );

create policy "submission_reviews_faculty_write" on public.submission_reviews
  for insert with check (
    reviewer_id = auth.uid()
    and public.has_college_role(college_id, array['faculty', 'super_admin'])
  );

-- ACADEMIC RESOURCES & TIMETABLES
create policy "academic_resources_college_read" on public.academic_resources
  for select using (public.is_verified_college_member(college_id));

create policy "academic_resources_college_insert" on public.academic_resources
  for insert with check (
    uploaded_by = auth.uid()
    and public.is_verified_college_member(college_id)
  );

create policy "timetables_college_read" on public.timetables
  for select using (public.is_verified_college_member(college_id));

create policy "timetable_entries_college_read" on public.timetable_entries
  for select using (public.is_verified_college_member(college_id));

-- SHARESPACE
create policy "listings_college_read" on public.resource_listings
  for select using (deleted_at is null and public.is_verified_college_member(college_id));

create policy "listings_owner_write" on public.resource_listings
  for all using (owner_id = auth.uid() and public.is_verified_college_member(college_id))
  with check (owner_id = auth.uid() and public.is_verified_college_member(college_id));

create policy "bookings_participant_read" on public.booking_requests
  for select using (
    (requester_id = auth.uid() or owner_id = auth.uid())
    and public.is_verified_college_member(college_id)
  );

create policy "bookings_requester_insert" on public.booking_requests
  for insert with check (
    requester_id = auth.uid()
    and public.is_verified_college_member(college_id)
  );

create policy "bookings_owner_update" on public.booking_requests
  for update using (owner_id = auth.uid() or requester_id = auth.uid());

-- COMMUNITY & MESSAGES (Blocks & Private Messages)
create policy "posts_college_read" on public.posts
  for select using (
    deleted_at is null
    and public.is_verified_college_member(college_id)
    and not exists (
      select 1 from public.blocks b
      where b.blocker_id = auth.uid() and b.blocked_id = posts.author_id
    )
  );

create policy "posts_college_insert" on public.posts
  for insert with check (
    author_id = auth.uid()
    and public.is_verified_college_member(college_id)
  );

create policy "messages_conversation_member_only" on public.messages
  for select using (
    public.is_verified_college_member(college_id)
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = messages.conversation_id
        and cm.user_id = auth.uid()
    )
  );

create policy "messages_insert_member" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = messages.conversation_id
        and cm.user_id = auth.uid()
    )
  );

-- FOOD EXPRESS (Strict student/canteen/delivery separation)
create policy "food_items_college_read" on public.food_items
  for select using (public.is_verified_college_member(college_id));

create policy "food_items_canteen_manage" on public.food_items
  for all using (
    public.has_college_role(college_id, array['canteen_owner', 'canteen_employee', 'super_admin'])
  );

create policy "food_orders_scoped_select" on public.food_orders
  for select using (
    student_id = auth.uid()
    or public.has_college_role(college_id, array['canteen_owner', 'canteen_employee', 'super_admin'])
    or exists (
      select 1 from public.delivery_assignments da
      where da.order_id = food_orders.id
        and da.delivery_employee_id = auth.uid()
    )
  );

create policy "food_orders_student_place" on public.food_orders
  for insert with check (
    student_id = auth.uid()
    and public.is_verified_college_member(college_id)
    and status = 'placed'
  );

create policy "delivery_assignments_scoped" on public.delivery_assignments
  for select using (
    delivery_employee_id = auth.uid()
    or public.has_college_role(college_id, array['canteen_owner', 'canteen_employee', 'super_admin'])
  );

create policy "payments_scoped" on public.payments
  for select using (
    exists (
      select 1 from public.food_orders o
      where o.id = payments.order_id and o.student_id = auth.uid()
    )
    or public.has_college_role(college_id, array['canteen_owner', 'delivery_employee', 'super_admin'])
  );

-- EVENTS, OPPORTUNITIES, HELPDESK, NOTIFICATIONS, AUDIT
create policy "events_college_read" on public.events
  for select using (public.is_verified_college_member(college_id));

create policy "opportunities_college_read" on public.opportunities
  for select using (public.is_verified_college_member(college_id));

create policy "opportunities_mod_admin_write" on public.opportunities
  for insert with check (
    public.has_college_role(college_id, array['moderator', 'super_admin'])
  );

create policy "tickets_own_or_admin" on public.support_tickets
  for select using (
    reporter_id = auth.uid()
    or public.has_college_role(college_id, array['moderator', 'super_admin'])
  );

create policy "tickets_insert_verified" on public.support_tickets
  for insert with check (
    reporter_id = auth.uid()
    and public.is_verified_college_member(college_id)
  );

create policy "notifications_own_only" on public.notifications
  for select using (user_id = auth.uid());

create policy "notifications_update_own" on public.notifications
  for update using (user_id = auth.uid());

create policy "audit_logs_admin_only" on public.audit_logs
  for select using (
    public.is_super_admin()
    or (college_id is not null and public.has_college_role(college_id, array['moderator', 'super_admin']))
  );
