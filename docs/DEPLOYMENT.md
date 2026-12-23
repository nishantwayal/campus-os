# Campus OS — Setup & Production Deployment Guide

## 1. Supabase Project Setup

1. Create a new project in [Supabase](https://supabase.com/).
2. Run the SQL migrations in order via the Supabase SQL Editor or Supabase CLI (`supabase db push`):
   - `supabase/migrations/001_initial_schema.sql` — All PostgreSQL tables, UUID primary keys, foreign keys, constraints, and indexes.
   - `supabase/migrations/002_rls_policies.sql` — Row Level Security (RLS) enabling strict `college_id` tenant isolation, verified membership checks, and database-enforced role authorization.
   - `supabase/migrations/003_storage_and_rpcs.sql` — Private storage buckets (`academic-resources`, `assignment-submissions`, `sharespace-images`, `helpdesk-attachments`), backend-enforced `transition_food_order` RPC, and `verify_delivery_pin` RPC.
   - `supabase/migrations/004_role_workspaces_and_timetable_batches.sql` — Role workspaces and timetable batches.
   - `supabase/migrations/005_signup_role_requests.sql` — Verified campus signup and role approval.
   - `supabase/migrations/006_role_specific_signup_details.sql` — Role-specific signup details and branch assignments.
   - `supabase/migrations/007_hierarchical_attendance_feedback.sql` — HOD branch scope, campus geofence settings, lecture check-ins, identity-bound surveys, reporting policies, and server-side validation RPCs.
3. Run `supabase/seed.sql` to populate roles, NMIET (`col_nmiet`), branches, semesters, First-Year divisions `A`–`P`, and approved campus delivery locations.

## 2. Authentication Providers

- In Supabase **Authentication → Providers**, enable Google and configure the OAuth client ID and secret from Google Cloud. Keep new user sign-ups enabled to allow first-time Google users to create an account; the same Google button signs in returning users.
- Add the deployed app URL (for example `https://campus.example.com/auth`) to Supabase's allowed redirect URLs. Set `VITE_SUPABASE_REDIRECT_URL` to that URL in the frontend environment.
- Phone sign-in is currently disabled in the app. Re-enable it only after configuring an SMS provider and a phone-number linking/verification flow.
- Apply provider-specific rate limits and test both callback and SMS delivery settings before launch.

### Provision the first Super Admin

Super Admin is intentionally unavailable in public signup. Create and confirm the trusted administrator in Supabase **Authentication → Users**, run `supabase/seed.sql` so the role exists, then run the following in the SQL Editor as the project owner. Replace the email with the administrator's confirmed account:

```sql
do $$
declare
  admin_user auth.users%rowtype;
begin
  select * into admin_user
  from auth.users
  where lower(email) = lower('admin@example.com')
    and email_confirmed_at is not null;

  if admin_user.id is null then
    raise exception 'No confirmed Auth user found for the supplied email';
  end if;

  insert into public.profiles (id, email, full_name, active_college_id)
  values (
    admin_user.id,
    admin_user.email,
    coalesce(nullif(admin_user.raw_user_meta_data ->> 'full_name', ''), split_part(admin_user.email, '@', 1)),
    null
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name;

  if not exists (
    select 1
    from public.user_roles
    where user_id = admin_user.id
      and role_key = 'super_admin'
  ) then
    insert into public.user_roles (user_id, college_id, role_key)
    values (admin_user.id, null, 'super_admin');
  end if;
end;
$$;
```

The administrator can then sign in with email/password or Google and leave the college selector blank. Campus users must still select their college and have a matching membership; the platform-wide login path checks the assigned `super_admin` role and does not grant roles based on the form.

## 3. Online Payment Integration (Optional — Food Express)

- Never place payment gateway secrets (`RAZORPAY_KEY_SECRET`) in frontend `.env` variables.
- Deploy the `supabase/functions/verify-payment/index.ts` Edge Function:
  ```bash
  supabase secrets set RAZORPAY_KEY_SECRET=your_secret_here
  supabase functions deploy verify-payment
  ```
- Set `VITE_PAYMENT_PROVIDER=razorpay` and `VITE_RAZORPAY_KEY_ID=rzp_live_...` in your frontend environment only after deploying the Edge Function.
- Until configured, Food Express safely restricts checkout to **Cash at Delivery** and **UPI at Delivery**, and never marks online payments as `paid_verified` from client state.

## 4. Frontend Deployment (Vercel / Netlify / Cloudflare Pages)

1. Build command: `npm run build`
2. Output directory: `dist`
3. Vercel SPA fallback is configured in the repository's `vercel.json`; all React Router paths and Supabase auth callbacks (including `/auth`) serve `/index.html`.
4. Set environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_NAME=Campus OS`
   - `VITE_DEFAULT_COLLEGE_SLUG=nmiet`

## 5. Lecture Attendance Geofence

- Apply migration `007_hierarchical_attendance_feedback.sql` after migrations `001`–`006`.
- Sign in as Super Admin and set the campus latitude, longitude, and radius in **Lecture Attendance**. The default radius is 100 metres; supported values are 25–2,000 metres.
- The server snapshots the geofence when a lecture is created and calculates check-in distance. Raw student coordinates are not stored; only distance and reported accuracy are retained.
- Browser GPS discourages ordinary proxy check-ins but cannot guarantee resistance to spoofing. High-assurance assessments should use managed devices or additional on-campus controls.

## 6. Security Checklist Before Launch

- Verify RLS is enabled on every table (`002_rls_policies.sql`).
- Confirm only trusted Super Admins have `super_admin` rows in `public.user_roles`.
- Confirm storage buckets are private and accessed only via authenticated signed URLs.
- Import and verify the official NMIET Divisions A–P timetable via the Timetable JSON digitizer using a verified Faculty or Super Admin account.
- Configure and verify the campus geofence before enabling lecture attendance.
