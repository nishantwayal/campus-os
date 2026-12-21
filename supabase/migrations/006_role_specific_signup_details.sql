-- Collect student academic data only for student signups. Other role applicants
-- are associated with their college and submit role-specific proof details.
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

  if selected_role = 'student' then
    if nullif(trim(signup_metadata ->> 'enrollment_no'), '') is null then
      raise exception 'Student roll number is required';
    end if;
    if coalesce((signup_metadata ->> 'academic_year') !~ '^[1-4]$', true) then
      raise exception 'A valid academic year is required';
    end if;
    if coalesce(signup_metadata ->> 'batch' not in ('1', '2', '3'), true) then
      raise exception 'A valid student batch is required';
    end if;
    if coalesce((signup_metadata ->> 'semester_number') !~ '^[1-9][0-9]*$', true) then
      raise exception 'A valid semester is required';
    end if;

    selected_semester_number := (signup_metadata ->> 'semester_number')::integer;
    if selected_semester_number > 12 then
      raise exception 'Selected semester was not found';
    end if;

    select id into selected_branch_id
    from public.branches
    where college_id = selected_college_id
      and code = nullif(signup_metadata ->> 'branch_code', '');
    select id into selected_semester_id
    from public.semesters
    where college_id = selected_college_id
      and number = selected_semester_number;
    select id into selected_division_id
    from public.divisions
    where college_id = selected_college_id
      and branch_id = selected_branch_id
      and semester_id = selected_semester_id
      and name = nullif(signup_metadata ->> 'division_name', '');

    if selected_branch_id is null or selected_semester_id is null or selected_division_id is null then
      raise exception 'Selected academic section was not found';
    end if;
  end if;

  insert into public.profiles (id, email, full_name, enrollment_no, active_college_id)
  select id, coalesce(email, ''), coalesce(raw_user_meta_data ->> 'full_name', split_part(email, '@', 1)),
         case when selected_role = 'student' then nullif(raw_user_meta_data ->> 'enrollment_no', '') end,
         selected_college_id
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
    raise exception 'Role details are required for approval';
  end if;

  insert into public.verification_requests (
    user_id, college_id, branch_id, semester_id, division_id,
    requested_role, document_ref, status
  )
  select signup_user_id, selected_college_id, null, null, null,
         selected_role, trim(signup_metadata ->> 'role_proof_ref'),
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
