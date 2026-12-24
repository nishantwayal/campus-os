-- Lecture-wise, location-verified attendance with identity-bound post-lecture feedback.

alter table public.roles
  drop constraint if exists roles_key_check;

alter table public.roles
  add constraint roles_key_check check (key in (
    'student', 'senior', 'faculty', 'class_representative',
    'club_coordinator', 'canteen_owner', 'canteen_employee',
    'delivery_employee', 'moderator', 'principal', 'hod', 'super_admin'
  ));

insert into public.roles (key, label, requires_approval)
values ('hod', 'Head of Department', true)
on conflict (key) do nothing;

alter table public.user_roles
  add column if not exists branch_id uuid references public.branches(id) on delete cascade;

create or replace function public.has_department_role(
  target_college_id uuid,
  target_branch_id uuid,
  allowed_roles text[]
)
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
      and (
        ur.role_key = 'super_admin'
        or ur.role_key <> 'hod'
        or ur.branch_id = target_branch_id
      )
  );
$$;

alter table public.colleges
  add column if not exists attendance_latitude numeric(9, 6),
  add column if not exists attendance_longitude numeric(9, 6),
  add column if not exists attendance_radius_m integer not null default 100;

alter table public.colleges
  drop constraint if exists colleges_attendance_location_pair_check,
  add constraint colleges_attendance_location_pair_check
    check ((attendance_latitude is null) = (attendance_longitude is null)),
  drop constraint if exists colleges_attendance_coordinates_check,
  add constraint colleges_attendance_coordinates_check
    check (
      attendance_latitude is null
      or (attendance_latitude between -90 and 90 and attendance_longitude between -180 and 180)
    ),
  drop constraint if exists colleges_attendance_radius_check,
  add constraint colleges_attendance_radius_check
    check (attendance_radius_m between 25 and 2000);

create table public.lecture_attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  division_id uuid not null references public.divisions(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  geofence_latitude numeric(9, 6) not null,
  geofence_longitude numeric(9, 6) not null,
  geofence_radius_m integer not null check (geofence_radius_m between 25 and 2000),
  survey_enabled boolean not null default false,
  survey_required boolean not null default false,
  survey_questions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(survey_questions) = 'array'),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (not survey_required or survey_enabled)
);

create table public.lecture_check_ins (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lecture_attendance_sessions(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'present' check (status in ('pending_feedback', 'present')),
  distance_m integer not null check (distance_m >= 0),
  accuracy_m numeric(8, 2) not null check (accuracy_m between 0 and 100),
  checked_in_at timestamptz not null default now(),
  unique (session_id, student_id)
);

create table public.lecture_survey_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.lecture_attendance_sessions(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  submitted_at timestamptz not null default now(),
  unique (session_id, student_id)
);

create index lecture_attendance_sessions_section_idx
  on public.lecture_attendance_sessions (college_id, branch_id, semester_id, division_id, starts_at desc);
create index lecture_check_ins_student_idx
  on public.lecture_check_ins (student_id, checked_in_at desc);
create index lecture_survey_responses_student_idx
  on public.lecture_survey_responses (student_id, submitted_at desc);

create or replace function public.is_valid_lecture_survey_questions(p_questions jsonb)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  v_question jsonb;
  v_option jsonb;
  v_id text;
begin
  if p_questions is null then
    return false;
  end if;
  if jsonb_typeof(p_questions) <> 'array' then
    return false;
  end if;
  if jsonb_array_length(p_questions) > 12 then
    return false;
  end if;

  for v_question in select value from jsonb_array_elements(p_questions)
  loop
    if jsonb_typeof(v_question) <> 'object' then
      return false;
    end if;
    v_id := v_question ->> 'id';
    if v_id is null
      or length(trim(v_id)) = 0
      or length(v_id) > 80
      or (v_question ->> 'prompt') is null
      or length(trim(v_question ->> 'prompt')) not between 1 and 240
      or (v_question ->> 'type') is null
      or (v_question ->> 'type') not in ('text', 'choice', 'rating') then
      return false;
    end if;
    if exists (
      select 1
      from jsonb_array_elements(p_questions) as item(value)
      where item.value ->> 'id' = v_id
      group by item.value ->> 'id'
      having count(*) > 1
    ) then
      return false;
    end if;
    if v_question ->> 'type' = 'choice' then
      if jsonb_typeof(v_question -> 'options') is distinct from 'array' then
        return false;
      end if;
      if jsonb_array_length(v_question -> 'options') < 2 then
        return false;
      end if;
      for v_option in select value from jsonb_array_elements(v_question -> 'options')
      loop
        if jsonb_typeof(v_option) <> 'string' or length(trim(v_option #>> '{}')) = 0 then
          return false;
        end if;
      end loop;
    end if;
  end loop;
  return true;
end;
$$;

alter table public.lecture_attendance_sessions enable row level security;
alter table public.lecture_check_ins enable row level security;
alter table public.lecture_survey_responses enable row level security;

create policy "lecture_sessions_scoped_read" on public.lecture_attendance_sessions
  for select using (
    (
      faculty_id = auth.uid()
      and public.has_college_role(college_id, array['faculty'])
    )
    or public.has_college_role(college_id, array['principal', 'super_admin'])
    or public.has_department_role(college_id, branch_id, array['hod'])
    or (
      public.is_verified_college_member(college_id)
      and exists (
        select 1
        from public.college_memberships m
        where m.user_id = auth.uid()
          and m.college_id = lecture_attendance_sessions.college_id
          and m.branch_id = lecture_attendance_sessions.branch_id
          and m.semester_id = lecture_attendance_sessions.semester_id
          and m.division_id = lecture_attendance_sessions.division_id
          and m.verification_status = 'verified'
      )
    )
  );

create policy "lecture_check_ins_scoped_read" on public.lecture_check_ins
  for select using (
    student_id = auth.uid()
    or exists (
      select 1
      from public.lecture_attendance_sessions s
      where s.id = lecture_check_ins.session_id
        and (
          (s.faculty_id = auth.uid() and public.has_college_role(s.college_id, array['faculty']))
          or public.has_college_role(s.college_id, array['principal', 'super_admin'])
          or public.has_department_role(s.college_id, s.branch_id, array['hod'])
        )
    )
  );

create policy "lecture_survey_responses_scoped_read" on public.lecture_survey_responses
  for select using (
    student_id = auth.uid()
    or exists (
      select 1
      from public.lecture_attendance_sessions s
      where s.id = lecture_survey_responses.session_id
        and (
          (s.faculty_id = auth.uid() and public.has_college_role(s.college_id, array['faculty']))
          or public.has_college_role(s.college_id, array['principal', 'super_admin'])
          or public.has_department_role(s.college_id, s.branch_id, array['hod'])
        )
    )
  );

create or replace function public.get_lecture_attendance_roster(p_college_id uuid)
returns table (
  session_id uuid,
  division_id uuid,
  student_id uuid,
  student_name text,
  enrollment_no text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null
    or not (
      public.has_college_role(p_college_id, array['faculty', 'principal', 'super_admin'])
      or exists (
        select 1 from public.user_roles ur
        where ur.user_id = auth.uid()
          and ur.college_id = p_college_id
          and ur.role_key = 'hod'
          and ur.branch_id is not null
      )
    )
    or (
      not public.is_super_admin()
      and not public.is_verified_college_member(p_college_id)
    ) then
    raise exception 'Verified faculty or administrative access is required';
  end if;

  return query
  select s.id, s.division_id, m.user_id, p.full_name, p.enrollment_no
  from public.lecture_attendance_sessions s
  join public.college_memberships m
    on m.college_id = s.college_id
    and m.branch_id = s.branch_id
    and m.semester_id = s.semester_id
    and m.division_id = s.division_id
    and m.verification_status = 'verified'
  join public.user_roles ur
    on ur.user_id = m.user_id
    and ur.college_id = s.college_id
    and ur.role_key = 'student'
  join public.profiles p on p.id = m.user_id
  where s.college_id = p_college_id
    and (
      public.has_college_role(p_college_id, array['principal', 'super_admin'])
      or public.has_department_role(p_college_id, s.branch_id, array['hod'])
      or (s.faculty_id = auth.uid() and public.has_college_role(p_college_id, array['faculty']))
    );
end;
$$;

create or replace function public.create_lecture_attendance_session(
  p_college_id uuid,
  p_branch_id uuid,
  p_semester_id uuid,
  p_division_id uuid,
  p_subject_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_survey_enabled boolean default false,
  p_survey_required boolean default false,
  p_survey_questions jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_latitude numeric(9, 6);
  v_longitude numeric(9, 6);
  v_radius integer;
  v_session_id uuid;
begin
  if auth.uid() is null
    or not public.has_college_role(p_college_id, array['faculty'])
    or not public.is_verified_college_member(p_college_id) then
    raise exception 'Verified faculty access is required';
  end if;
  if p_ends_at <= p_starts_at then
    raise exception 'Lecture end time must be after its start time';
  end if;
  if p_survey_required and not p_survey_enabled then
    raise exception 'A required survey must be enabled';
  end if;
  if not public.is_valid_lecture_survey_questions(p_survey_questions) then
    raise exception 'Survey questions are invalid or exceed the 12-question limit';
  end if;
  if p_survey_enabled and jsonb_array_length(p_survey_questions) = 0 then
    raise exception 'Enabled surveys require 1 to 12 questions';
  end if;
  if not exists (
    select 1
    from public.divisions d
    join public.subjects s
      on s.college_id = d.college_id
      and s.branch_id = d.branch_id
      and s.semester_id = d.semester_id
    where d.id = p_division_id
      and d.college_id = p_college_id
      and d.branch_id = p_branch_id
      and d.semester_id = p_semester_id
      and s.id = p_subject_id
  ) then
    raise exception 'Selected subject and section do not belong to this college';
  end if;

  select attendance_latitude, attendance_longitude, attendance_radius_m
    into v_latitude, v_longitude, v_radius
  from public.colleges
  where id = p_college_id and is_active;
  if v_latitude is null or v_longitude is null then
    raise exception 'A campus geofence must be configured before taking attendance';
  end if;

  insert into public.lecture_attendance_sessions (
    college_id, branch_id, semester_id, division_id, subject_id, faculty_id,
    starts_at, ends_at, geofence_latitude, geofence_longitude, geofence_radius_m,
    survey_enabled, survey_required, survey_questions
  ) values (
    p_college_id, p_branch_id, p_semester_id, p_division_id, p_subject_id, auth.uid(),
    p_starts_at, p_ends_at, v_latitude, v_longitude, v_radius,
    p_survey_enabled, p_survey_required, p_survey_questions
  )
  returning id into v_session_id;
  return v_session_id;
end;
$$;

create or replace function public.update_lecture_survey_settings(
  p_session_id uuid,
  p_survey_enabled boolean,
  p_survey_required boolean,
  p_survey_questions jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null
    or not exists (
      select 1
      from public.lecture_attendance_sessions s
      where s.id = p_session_id
        and s.faculty_id = auth.uid()
        and public.has_college_role(s.college_id, array['faculty'])
        and public.is_verified_college_member(s.college_id)
    ) then
    raise exception 'Only the faculty member who created this lecture can change its survey';
  end if;
  if p_survey_required and not p_survey_enabled then
    raise exception 'A required survey must be enabled';
  end if;
  if p_survey_enabled and exists (
    select 1
    from public.lecture_attendance_sessions s
    where s.id = p_session_id
      and now() > s.ends_at + interval '24 hours'
  ) then
    raise exception 'The post-lecture survey window has ended';
  end if;
  if not public.is_valid_lecture_survey_questions(p_survey_questions) then
    raise exception 'Survey questions are invalid or exceed the 12-question limit';
  end if;
  if p_survey_enabled and jsonb_array_length(p_survey_questions) = 0 then
    raise exception 'Enabled surveys require 1 to 12 questions';
  end if;

  update public.lecture_attendance_sessions
  set survey_enabled = p_survey_enabled,
      survey_required = p_survey_required,
      survey_questions = p_survey_questions
  where id = p_session_id;

  update public.lecture_check_ins c
  set status = case
    when p_survey_enabled and p_survey_required
      and not exists (
        select 1 from public.lecture_survey_responses r
        where r.session_id = c.session_id and r.student_id = c.student_id
      ) then 'pending_feedback'
    else 'present'
  end
  where c.session_id = p_session_id;
end;
$$;

create or replace function public.submit_lecture_check_in(
  p_session_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_m double precision
)
returns public.lecture_check_ins
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.lecture_attendance_sessions;
  v_distance_m double precision;
  v_check_in public.lecture_check_ins;
begin
  if auth.uid() is null then
    raise exception 'Sign in before checking in';
  end if;
  select * into v_session
  from public.lecture_attendance_sessions
  where id = p_session_id;
  if not found then
    raise exception 'Lecture session not found';
  end if;
  if not public.has_college_role(v_session.college_id, array['student'])
    or not public.is_verified_college_member(v_session.college_id)
    or not exists (
      select 1 from public.college_memberships m
      where m.user_id = auth.uid()
        and m.college_id = v_session.college_id
        and m.branch_id = v_session.branch_id
        and m.semester_id = v_session.semester_id
        and m.division_id = v_session.division_id
        and m.verification_status = 'verified'
    ) then
    raise exception 'Verified students in this section can check in';
  end if;
  if now() < v_session.starts_at - interval '15 minutes' or now() > v_session.ends_at then
    raise exception 'This lecture is outside its attendance check-in window';
  end if;
  if p_latitude is null or p_latitude not between -90 and 90
    or p_longitude is null or p_longitude not between -180 and 180
    or p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > 100 then
    raise exception 'A valid location with accuracy of 100 metres or better is required';
  end if;

  v_distance_m := 6371000 * 2 * asin(sqrt(
    power(sin(radians(p_latitude - v_session.geofence_latitude) / 2), 2)
    + cos(radians(v_session.geofence_latitude)) * cos(radians(p_latitude))
    * power(sin(radians(p_longitude - v_session.geofence_longitude) / 2), 2)
  ));
  if v_distance_m > v_session.geofence_radius_m then
    raise exception 'You are outside the campus attendance geofence';
  end if;

  insert into public.lecture_check_ins (
    session_id, college_id, student_id, status, distance_m, accuracy_m
  ) values (
    v_session.id,
    v_session.college_id,
    auth.uid(),
    case when v_session.survey_enabled and v_session.survey_required then 'pending_feedback' else 'present' end,
    round(v_distance_m)::integer,
    p_accuracy_m
  )
  returning * into v_check_in;
  return v_check_in;
end;
$$;

create or replace function public.submit_lecture_survey(
  p_session_id uuid,
  p_answers jsonb
)
returns public.lecture_survey_responses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.lecture_attendance_sessions;
  v_question jsonb;
  v_answer text;
  v_key text;
  v_response public.lecture_survey_responses;
begin
  if auth.uid() is null then
    raise exception 'Sign in before submitting feedback';
  end if;
  select * into v_session
  from public.lecture_attendance_sessions
  where id = p_session_id;
  if not found then
    raise exception 'Lecture session not found';
  end if;
  if not public.has_college_role(v_session.college_id, array['student'])
    or not public.is_verified_college_member(v_session.college_id)
    or not exists (
      select 1 from public.lecture_check_ins c
      where c.session_id = v_session.id and c.student_id = auth.uid()
    ) then
    raise exception 'Only an authenticated student who checked in can respond';
  end if;
  if not v_session.survey_enabled then
    raise exception 'The faculty has not enabled this survey';
  end if;
  if now() < v_session.ends_at or now() > v_session.ends_at + interval '24 hours' then
    raise exception 'The post-lecture survey is not currently open';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Survey answers must be an object';
  end if;

  for v_key in select jsonb_object_keys(p_answers)
  loop
    if jsonb_typeof(p_answers -> v_key) <> 'string' then
      raise exception 'Survey answers must be text values';
    end if;
    if not exists (
      select 1 from jsonb_array_elements(v_session.survey_questions) q
      where q ->> 'id' = v_key
    ) then
      raise exception 'Survey response contains an unknown question';
    end if;
  end loop;

  for v_question in select value from jsonb_array_elements(v_session.survey_questions)
  loop
    v_answer := nullif(trim(p_answers ->> (v_question ->> 'id')), '');
    if v_session.survey_required and v_answer is null then
      raise exception 'Complete every survey question before submitting';
    end if;
    if v_answer is not null and length(v_answer) > 2000 then
      raise exception 'Survey answers cannot exceed 2,000 characters';
    end if;
    if v_answer is not null and v_question ->> 'type' = 'choice'
      and not (coalesce(v_question -> 'options', '[]'::jsonb) ? v_answer) then
      raise exception 'Survey answer is not one of the available options';
    end if;
    if v_answer is not null and v_question ->> 'type' = 'rating'
      and v_answer !~ '^[1-5]$' then
      raise exception 'Survey rating must be between 1 and 5';
    end if;
  end loop;

  insert into public.lecture_survey_responses (
    session_id, college_id, student_id, answers
  ) values (
    v_session.id, v_session.college_id, auth.uid(), p_answers
  )
  on conflict (session_id, student_id) do update
    set answers = excluded.answers,
        submitted_at = now()
  returning * into v_response;
  update public.lecture_check_ins
  set status = 'present'
  where session_id = v_session.id and student_id = auth.uid();
  return v_response;
end;
$$;

create or replace function public.manage_college_role(
  p_user_id uuid,
  p_college_id uuid,
  p_role_key text,
  p_grant boolean,
  p_branch_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_super_admin() then
    raise exception 'Only a Super Admin can manage college roles';
  end if;
  if p_role_key is null or p_role_key not in (
    'student', 'senior', 'faculty', 'class_representative',
    'club_coordinator', 'canteen_owner', 'canteen_employee',
    'delivery_employee', 'moderator', 'principal', 'hod', 'super_admin'
  ) then
    raise exception 'This role cannot be assigned to a college member';
  end if;
  if not exists (
    select 1 from public.college_memberships
    where user_id = p_user_id and college_id = p_college_id
  ) then
    raise exception 'The selected user is not a member of this college';
  end if;
  if p_grant and p_role_key = 'hod' and not exists (
    select 1 from public.branches
    where id = p_branch_id and college_id = p_college_id
  ) then
    raise exception 'A Head of Department must be assigned to a branch';
  end if;

  if p_grant then
    insert into public.user_roles (user_id, college_id, role_key, granted_by, branch_id)
    values (p_user_id, p_college_id, p_role_key, auth.uid(), case when p_role_key = 'hod' then p_branch_id else null end)
    on conflict (user_id, college_id, role_key) do update
      set branch_id = excluded.branch_id,
          granted_by = excluded.granted_by,
          granted_at = now();
  else
    delete from public.user_roles
    where user_id = p_user_id
      and college_id = p_college_id
      and role_key = p_role_key;
  end if;
end;
$$;

revoke all on function public.create_lecture_attendance_session(
  uuid, uuid, uuid, uuid, uuid, timestamptz, timestamptz, boolean, boolean, jsonb
) from public, anon;
revoke all on function public.update_lecture_survey_settings(uuid, boolean, boolean, jsonb)
  from public, anon;
revoke all on function public.submit_lecture_check_in(uuid, double precision, double precision, double precision)
  from public, anon;
revoke all on function public.submit_lecture_survey(uuid, jsonb)
  from public, anon;
revoke all on function public.get_lecture_attendance_roster(uuid)
  from public, anon;
revoke all on function public.manage_college_role(uuid, uuid, text, boolean, uuid)
  from public, anon;
revoke all on function public.is_valid_lecture_survey_questions(jsonb)
  from public, anon;
grant execute on function public.create_lecture_attendance_session(
  uuid, uuid, uuid, uuid, uuid, timestamptz, timestamptz, boolean, boolean, jsonb
) to authenticated;
grant execute on function public.update_lecture_survey_settings(uuid, boolean, boolean, jsonb)
  to authenticated;
grant execute on function public.submit_lecture_check_in(uuid, double precision, double precision, double precision)
  to authenticated;
grant execute on function public.submit_lecture_survey(uuid, jsonb)
  to authenticated;
grant execute on function public.get_lecture_attendance_roster(uuid)
  to authenticated;
grant execute on function public.manage_college_role(uuid, uuid, text, boolean, uuid)
  to authenticated;
