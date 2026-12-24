# Campus OS — Your Entire College, Connected

Campus OS is a production-oriented, multi-college campus operating system built with **React, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query, Zod, and Supabase (PostgreSQL + Auth + Storage + Row Level Security + Edge Functions)**.

Initial launch institution: **NMIET (Nutan Maharashtra Institute of Engineering & Technology), Maharashtra, India** — engineered for multi-college isolation from day one.

---

## Core Modules Implemented

1. **Multi-College Auth, Onboarding & Verification**:
   - Applicants choose their position as the first signup step and only see relevant fields. Students provide roll number, academic year, semester, section, and batch; non-students submit role-specific details and wait for Super Admin approval without student access.
   - Super Admins approve role requests and can preview each role's landing dashboard. Role approval grants access only after the account signs in again.
   - Database-backed RBAC across 12 roles: `student`, `senior`, `faculty`, `class_representative`, `club_coordinator`, `canteen_owner`, `canteen_employee`, `delivery_employee`, `moderator`, `hod`, `principal`, `super_admin`.
2. **Home Dashboard**:
   - Personalized welcome, college & branch/division summary, 4 quick actions (`Find Notes`, `Order Food`, `Share Resource`, `Ask Community`), attendance snapshot, timetable preview, active Food Express order, deadlines, notes, events, and ShareSpace highlights.
3. **Academic Hub (`College → Branch → Semester → Division → Subject`)**:
   - **Attendance**: Student-maintained lecture tracker (explicitly labelled non-official), subject-wise & overall percentages, configurable target threshold, shortage warnings, classes needed to recover, safe-to-miss buffer, and editable audit history.
   - **Assignments**: Clearly distinguishes `Faculty Posted` vs `Student Shared` work; students cannot impersonate faculty or create official deadlines; submission upload + faculty review (`reviewed` / `returned` + feedback).
   - **Notes & Resource Library**: PDF notes, handwritten notes, PYQs, sample papers, solved assignments, practical files, lab manuals, and study guides with filters, search, preview modal, helpful votes, reporting, and missing-resource requests.
4. **Attendance & Timetable**:
   - Supports NMIET First-Year Divisions **A–P** and timetable filtering by section and batches **1–3**, without fabricating unverified timings or faculty names.
   - Includes an import-ready JSON Timetable Digitizer so verified faculty/CRs/admins can import official timetables.
   - The **Lecture Attendance Portal** provides faculty-created lecture sessions, server-checked browser geofencing, and identity-bound post-lecture feedback surveys. Faculty can enable surveys, make them mandatory, and view section reports; HODs see their assigned branch, Principals see their college, and Super Admins have cross-college visibility.
5. **ShareSpace**:
   - Peer resource marketplace (`Books`, `Engineering calculators`, `Tools`, `Lab equipment`, `Project components`, `Electronics`, `Stationery`, `Sports equipment`, `Other useful resources`) supporting free sharing, borrowing, paid renting, selling, and wanted listings, booking requests, pickup/return tracking, offline payment status tracking, and owner chat.
6. **Student Community**:
   - Branch, semester, interest, study, and hackathon teammate groups; discussions with replies, likes, tags, reporting, direct messaging, and anonymous academic questions (linked internally to the real author ID for moderation).
7. **Senior Connect**:
   - Verified senior discovery, branch/exam/career mentorship requests, availability status, ratings, and private messaging.
8. **Food Express**:
   - Main campus canteen ordering with Building → Floor → Room delivery, capacity-enforced delivery slots, immediate & scheduled pre-orders, Cash/UPI at delivery, server-verified online payment architecture, Canteen Owner kitchen & menu dashboard, and Delivery Employee queue with **4-digit PIN verification** and separate payment collection recording.
9. **Events & Clubs, Internships & Opportunities, Campus Helpdesk, Administration, Global Search & Notifications**:
   - Full ticket lifecycle (`Open`, `Assigned`, `In Progress`, `Resolved`, `Closed`), verified opportunities publishing, multi-college tenant admin, verification queue, moderation queue, audit logs, and college-scoped global search across 9 categories.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional for Demo Mode)
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
- **Without Supabase credentials**: Campus OS automatically runs in a clearly labelled **Demo Mode** backed by `localStorage` and local sample data, with instant switching across all demo personas (Student, Verified Senior, Faculty, HOD, Class Representative, Canteen Owner, Delivery Employee, Moderator, Super Admin, and an isolated second-college tenant `PIED`).
- **With Supabase credentials**: Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` and apply the migrations in `supabase/migrations/`.
- Apply migrations `004_role_workspaces_and_timetable_batches.sql` through `007_hierarchical_attendance_feedback.sql` for role workspaces, approval requests, role-specific signup details, and lecture attendance/feedback.
- A Super Admin must set the campus latitude, longitude, and geofence radius (default 100 m) in the Lecture Attendance portal before faculty can create sessions. Browser geolocation discourages ordinary proxy check-ins but cannot prevent sophisticated GPS spoofing.

### 3. Run Development Server, Typecheck, Tests & Production Build
```bash
npm run dev
npm run typecheck
npm test
npm run build
```

---

## Project Structure

```text
src/
  app/            # Global CampusContext state & providers
  components/ui/  # Reusable UI primitives, badges, 3D emblem, toasts
  data/           # Clearly labelled demo seed dataset
  layouts/        # Desktop sidebar, top search/notifications, mobile bottom nav
  lib/            # Supabase client, file upload validation, utilities
  modules/        # Dashboard, Academics, Attendance, ShareSpace, Community, Senior Connect,
                  # Food Express, Timetable, Events, Opportunities, Helpdesk, Admin
  pages/          # AuthPage, ProfilePage
  services/       # Attendance math/location, Food order state machine, Global search
  styles/         # Tailwind & CSS theme tokens (#17243A, #F5F3EE, #E68B48, #3D806B, #8B9BB4)
  test/           # Vitest unit & integration tests
  types/          # Strict TypeScript domain models
supabase/
  migrations/     # SQL schema, RLS policies, storage/RPCs, and hierarchical attendance/feedback
  functions/      # Edge function: verify-payment (server-side signature verification)
  seed.sql        # NMIET initial college, branches, semesters, FE divisions A-P
docs/
  DEPLOYMENT.md   # Supabase & frontend production deployment guide
```
