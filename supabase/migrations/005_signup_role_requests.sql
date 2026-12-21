-- Create a base profile and route each signup to student access or an approval queue.
create or replace function public.complete_campus_signup()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  signup_user_id uuid := auth.uid();
  signup_metadata jsonb;
  selected_role text;
  selected_college_id uuid;
  selected_branch_id uuid;
  selected_semester_id uuid;
  selected_division_id uuid;
  selected_semester_number integer;
begin
  if signup_user_id is null then
    raise exception 'Authentication required';
  end if;

  select raw_user_meta_data into signup_metadata
  from auth.users
  where id = signup_user_id;

  if signup_metadata ->> 'requested_role' is null and exists (
    select 1 from public.user_roles where user_id = signup_user_id
  ) then
    return;
  end if;

  selected_role := coalesce(signup_metadata ->> 'requested_role', 'student');
  if selected_role not in (
    'student', 'senior', 'faculty', 'class_representative',
    'club_coordinator', 'canteen_owner', 'canteen_employee',
    'delivery_employee', 'moderator', 'principal'
  ) then
    raise exception 'Unsupported signup role';
  end if;

  if exists (
    select 1 from public.user_roles
    where user_id = signup_user_id and role_key = selected_role
  ) then
    return;
  end if;
  if selected_role <> 'student' and exists (
    select 1 from public.verification_requests
    where user_id = signup_user_id and requested_role = selected_role
  ) then
    return;
  end if;

  select id into selected_college_id
  from public.colleges
  where slug = coalesce(signup_metadata ->> 'college_slug', 'nmiet')
    and is_active;
  if selected_college_id is null then
    raise exception 'Selected college was not found';
  end if;

  selected_semester_number := coalesce((signup_metadata ->> 'semester_number')::integer, 1);
  select id into selected_branch_id
  from public.branches
  where college_id = selected_college_id
    and code = coalesce(signup_metadata ->> 'branch_code', 'FE');
  select id into selected_semester_id
  from public.semesters
  where college_id = selected_college_id
    and number = selected_semester_number;
  select id into selected_division_id
  from public.divisions
  where college_id = selected_college_id
    and branch_id = selected_branch_id
    and semester_id = selected_semester_id
    and name = coalesce(signup_metadata ->> 'division_name', 'A');

  if selected_branch_id is null or selected_semester_id is null or selected_division_id is null then
    raise exception 'Selected academic section was not found';
  end if;

  insert into public.profiles (id, email, full_name, enrollment_no, active_college_id)
  select id, coalesce(email, ''), coalesce(raw_user_meta_data ->> 'full_name', split_part(email, '@', 1)),
         nullif(raw_user_meta_data ->> 'enrollment_no', ''), selected_college_id
  from auth.users where id = signup_user_id
  on conflict (id) do update
  set email = excluded.email,
      full_name = excluded.full_name,
      enrollment_no = coalesce(excluded.enrollment_no, public.profiles.enrollment_no),
      active_college_id = excluded.active_college_id,
      updated_at = now();

  insert into public.college_memberships (
    user_id, college_id, branch_id, semester_id, division_id, verification_status
  )
  values (
    signup_user_id, selected_college_id, selected_branch_id, selected_semester_id,
    selected_division_id,
    case when selected_role = 'student' then 'unverified' else 'verification_pending' end
  )
  on conflict (user_id, college_id) do update
  set branch_id = excluded.branch_id,
      semester_id = excluded.semester_id,
      division_id = excluded.division_id,
      verification_status = case
        when public.college_memberships.verification_status = 'verified' then 'verified'
        else excluded.verification_status
      end,
      updated_at = now();

  if selected_role = 'student' then
    insert into public.user_roles (user_id, college_id, role_key)
    values (signup_user_id, selected_college_id, 'student')
    on conflict (user_id, college_id, role_key) do nothing;
    return;
  end if;

  if nullif(trim(signup_metadata ->> 'role_proof_ref'), '') is null then
    raise exception 'Role proof reference is required';
  end if;

  insert into public.verification_requests (
    user_id, college_id, branch_id, semester_id, division_id,
    requested_role, document_ref, status
  )
  select signup_user_id, selected_college_id, selected_branch_id, selected_semester_id,
         selected_division_id, selected_role, trim(signup_metadata ->> 'role_proof_ref'),
         'verification_pending'
  where not exists (
    select 1 from public.verification_requests
    where user_id = signup_user_id and requested_role = selected_role
      and status = 'verification_pending'
  );
end;
$$;

revoke all on function public.complete_campus_signup() from public, anon;
grant execute on function public.complete_campus_signup() to authenticated;

-- Only a Super Admin can grant a requested role; reviewers can still reject requests.
create or replace function public.review_role_request(
  request_id uuid,
  decision text,
  review_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  request_row public.verification_requests%rowtype;
begin
  if auth.uid() is null or not public.is_super_admin() then
    raise exception 'Only a Super Admin can review role requests';
  end if;
  if decision not in ('verified', 'rejected') then
    raise exception 'Invalid review decision';
  end if;

  select * into request_row
  from public.verification_requests
  where id = request_id and status = 'verification_pending'
  for update;
  if not found then
    raise exception 'Pending role request was not found';
  end if;

  update public.verification_requests
  set status = decision,
      review_notes = review_note,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = request_row.id;

  update public.college_memberships
  set verification_status = decision,
      verified_by = case when decision = 'verified' then auth.uid() else null end,
      verified_at = case when decision = 'verified' then now() else null end,
      updated_at = now()
  where user_id = request_row.user_id and college_id = request_row.college_id;

  if decision = 'verified' then
    insert into public.user_roles (user_id, college_id, role_key, granted_by)
    values (request_row.user_id, request_row.college_id, request_row.requested_role, auth.uid())
    on conflict (user_id, college_id, role_key) do nothing;
  end if;
end;
$$;

revoke all on function public.review_role_request(uuid, text, text) from public, anon;
grant execute on function public.review_role_request(uuid, text, text) to authenticated;

drop policy if exists "verification_requests_review_admin" on public.verification_requests;
create policy "verification_requests_review_super_admin" on public.verification_requests
  for update using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "memberships_admin_approve" on public.college_memberships;
create policy "memberships_approve_super_admin" on public.college_memberships
  for update using (public.is_super_admin())
  with check (public.is_super_admin());
