import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileText,
  MessageCircle,
  Package,
  ShieldAlert,
  UtensilsCrossed,
} from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import {
  Badge,
  Campus3DEmblem,
  EmptyState,
  PageTransition,
  SurfaceCard,
} from '@/components/ui/MotionPrimitives';
import { formatCurrencyInr, formatShortDate } from '@/lib/utils';
import { summarizeOverallAttendance } from '@/services/attendanceService';

export const HomeDashboardPage: React.FC = () => {
  const { isDemoMode, currentUser, activeCollege, state } = useCampus();
  const navigate = useNavigate();

  const collegeId = currentUser?.collegeId;
  const isVerified = currentUser?.verificationStatus === 'verified';

  const branch = state.branches.find((b) => b.id === currentUser?.branchId);
  const semester = state.semesters.find((s) => s.id === currentUser?.semesterId);
  const division = state.divisions.find((d) => d.id === currentUser?.divisionId);

  const collegeSubjects = useMemo(
    () =>
      state.subjects.filter(
        (s) =>
          s.collegeId === collegeId &&
          (!currentUser?.branchId || s.branchId === currentUser.branchId) &&
          (!currentUser?.semesterId || s.semesterId === currentUser.semesterId),
      ),
    [collegeId, currentUser?.branchId, currentUser?.semesterId, state.subjects],
  );

  const userAttendance = useMemo(() => {
    if (!currentUser || !collegeId) return [];
    return state.attendanceRecords.filter(
      (r) => r.collegeId === collegeId && r.userId === currentUser.id,
    );
  }, [collegeId, currentUser, state.attendanceRecords]);

  const attendanceSummary = useMemo(
    () =>
      summarizeOverallAttendance(
        collegeSubjects,
        userAttendance,
        activeCollege?.attendanceThreshold ?? 75,
      ),
    [activeCollege?.attendanceThreshold, collegeSubjects, userAttendance],
  );

  const collegeAssignments = useMemo(
    () =>
      isVerified && collegeId
        ? state.assignments.filter((a) => a.collegeId === collegeId).slice(0, 3)
        : [],
    [collegeId, isVerified, state.assignments],
  );

  const recentResources = useMemo(
    () =>
      isVerified && collegeId
        ? state.resources.filter((r) => r.collegeId === collegeId).slice(0, 3)
        : [],
    [collegeId, isVerified, state.resources],
  );

  const recentShare = useMemo(
    () =>
      isVerified && collegeId
        ? state.shareListings.filter((l) => l.collegeId === collegeId).slice(0, 2)
        : [],
    [collegeId, isVerified, state.shareListings],
  );

  const recentPosts = useMemo(
    () =>
      isVerified && collegeId
        ? state.communityPosts.filter((p) => p.collegeId === collegeId).slice(0, 2)
        : [],
    [collegeId, isVerified, state.communityPosts],
  );

  const upcomingEvents = useMemo(
    () =>
      isVerified && collegeId
        ? state.events.filter((e) => e.collegeId === collegeId).slice(0, 2)
        : [],
    [collegeId, isVerified, state.events],
  );

  const activeFoodOrder = useMemo(
    () =>
      isVerified && currentUser
        ? state.foodOrders.find(
            (o) =>
              o.collegeId === collegeId &&
              o.studentId === currentUser.id &&
              !['delivered', 'cancelled', 'rejected', 'refunded'].includes(o.status),
          )
        : undefined,
    [collegeId, currentUser, isVerified, state.foodOrders],
  );

  const todayName = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const todayShort = new Date().toLocaleDateString('en-US', { weekday: 'short' });
  const todaysClasses = useMemo(
    () =>
      isVerified && collegeId
        ? state.timetableEntries.filter(
            (t) =>
              t.collegeId === collegeId &&
              (!currentUser?.divisionId || t.divisionId === currentUser.divisionId) &&
              t.day === todayShort,
          )
        : [],
    [collegeId, currentUser?.divisionId, isVerified, state.timetableEntries, todayShort],
  );

  const quickActions = [
    {
      label: 'Find Notes',
      subtitle: 'PYQs, manuals & PDFs',
      icon: BookOpen,
      route: '/academics?tab=resources',
      tone: 'bg-navy text-ivory dark:bg-navy-700',
    },
    {
      label: 'Order Food',
      subtitle: 'Main Canteen express',
      icon: UtensilsCrossed,
      route: '/food-express',
      tone: 'bg-amber text-navy-900',
    },
    {
      label: 'Share Resource',
      subtitle: 'Lend, rent or sell gear',
      icon: Package,
      route: '/sharespace',
      tone: 'bg-campusGreen text-ivory',
    },
    {
      label: 'Ask Community',
      subtitle: 'Peer & senior answers',
      icon: MessageCircle,
      route: '/community',
      tone: 'bg-ivory-200 text-navy dark:bg-navy-800 dark:text-ivory',
    },
  ];

  return (
    <PageTransition className="space-y-6">
      {/* Hero / Welcome Banner */}
      <SurfaceCard className="relative overflow-hidden bg-gradient-to-br from-navy to-navy-800 text-ivory dark:from-navy-800 dark:to-navy-900">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-campusSlate-200">
              <span>{todayName}</span>
              <span>•</span>
              <span>{activeCollege ? activeCollege.name : 'No College Affiliated Yet'}</span>
              {isDemoMode && <Badge tone="amber">Demo Sample Environment</Badge>}
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight md:text-3xl">
              Welcome back, {currentUser?.fullName.split(' ')[0] ?? 'Student'}
            </h1>
            <p className="text-sm text-campusSlate-200">
              {branch ? `${branch.code} (${branch.name})` : 'Select branch'} •{' '}
              {semester ? semester.label : 'Semester unset'} •{' '}
              {division ? `Division ${division.name}` : 'Division unset'}
            </p>
          </div>
          <Campus3DEmblem />
        </div>

        {/* 4 Primary Quick Actions */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quickActions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={() => navigate(act.route)}
              className={`group flex items-center justify-between rounded-2xl p-3.5 text-left shadow-sm transition-transform hover:-translate-y-0.5 ${act.tone}`}
            >
              <div>
                <div className="flex items-center gap-2 font-display text-sm font-bold">
                  <act.icon className="h-4 w-4" />
                  {act.label}
                </div>
                <div className="mt-0.5 text-[11px] opacity-85">{act.subtitle}</div>
              </div>
              <ArrowUpRight className="h-4 w-4 opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          ))}
        </div>
      </SurfaceCard>

      {!isVerified ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6 text-amber" />}
          title="College Verification Required"
          description="Your account is registered, but restricted college records (Academic Hub, ShareSpace, Community, Canteen ordering, and Timetable) stay locked until your college affiliation is verified."
          action={
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-ivory dark:bg-amber dark:text-navy-900"
            >
              Go to Profile & Verification
            </Link>
          }
        />
      ) : (
        <>
          {/* Row 1: Attendance Summary, Timetable Preview, Food Express Quick Access */}
          <div className="grid gap-5 lg:grid-cols-3">
            {/* Overall Attendance Summary */}
            <SurfaceCard interactive onClick={() => navigate('/academics?tab=attendance')}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-navy-400 dark:text-campusSlate-300">
                  Attendance Tracker
                </span>
                <Badge tone={attendanceSummary.isShortage ? 'red' : 'green'}>
                  Student-Maintained
                </Badge>
              </div>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="font-display text-3xl font-extrabold">
                  {attendanceSummary.percentage}%
                </span>
                <span className="text-xs text-navy-400 dark:text-campusSlate-300">
                  {attendanceSummary.attended}/{attendanceSummary.total} lectures (Target{' '}
                  {attendanceSummary.threshold}%)
                </span>
              </div>
              <p className="mt-2 text-xs text-navy-500 dark:text-campusSlate-200">
                {attendanceSummary.isShortage
                  ? `Attend ${attendanceSummary.classesNeededToReachTarget} consecutive classes to recover to ${attendanceSummary.threshold}%.`
                  : `On track — buffer of ${attendanceSummary.safeToMissCount} classes above target.`}
              </p>
            </SurfaceCard>

            {/* Timetable Preview */}
            <SurfaceCard interactive onClick={() => navigate('/timetable')}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-navy-400 dark:text-campusSlate-300">
                  Today’s Timetable ({todayShort})
                </span>
                <CalendarClock className="h-4 w-4 text-amber" />
              </div>
              {todaysClasses.length === 0 ? (
                <div className="mt-3 space-y-1.5">
                  <p className="text-sm font-semibold">Official Timetable Awaiting Import</p>
                  <p className="text-xs text-navy-400 dark:text-campusSlate-300">
                    Campus OS does not fabricate official NMIET timings. Import verified Division{' '}
                    {division?.name ?? 'A–P'} schedule in Timetable.
                  </p>
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  {todaysClasses.slice(0, 3).map((cls) => (
                    <div key={cls.id} className="flex items-center justify-between text-xs">
                      <span className="font-medium truncate">{cls.subjectName}</span>
                      <span className="font-mono text-navy-400">
                        {cls.startTime} • {cls.classroom}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>

            {/* Food Express Quick Access */}
            <SurfaceCard interactive onClick={() => navigate('/food-express')}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-navy-400 dark:text-campusSlate-300">
                  Food Express
                </span>
                <UtensilsCrossed className="h-4 w-4 text-amber" />
              </div>
              {activeFoodOrder ? (
                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold">
                      Order {activeFoodOrder.orderNumber}
                    </span>
                    <Badge tone="amber">{activeFoodOrder.status.replace(/_/g, ' ')}</Badge>
                  </div>
                  <p className="text-xs text-navy-400 dark:text-campusSlate-300">
                    Delivering to {activeFoodOrder.deliveryBuilding}, {activeFoodOrder.deliveryRoom} • PIN:{' '}
                    <strong className="font-mono text-navy dark:text-ivory">{activeFoodOrder.deliveryPin}</strong>
                  </p>
                </div>
              ) : (
                <div className="mt-3 space-y-1.5">
                  <p className="font-display text-sm font-bold">NMIET Main Canteen Open</p>
                  <p className="text-xs text-navy-400 dark:text-campusSlate-300">
                    Free campus classroom delivery on approved slots. Pre-order for lunch recess!
                  </p>
                </div>
              )}
            </SurfaceCard>
          </div>

          {/* Row 2: Assignments, Notes & Announcements */}
          <div className="grid gap-5 lg:grid-cols-3">
            <SurfaceCard className="lg:col-span-1">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                  <ClipboardList className="h-4 w-4 text-amber" /> Upcoming Deadlines
                </h2>
                <Link to="/academics?tab=assignments" className="text-xs font-medium text-amber-600 hover:underline dark:text-amber">
                  View all
                </Link>
              </div>
              <div className="space-y-2.5">
                {collegeAssignments.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={a.sourceType === 'faculty_posted' ? 'navy' : 'slate'}>
                        {a.sourceType === 'faculty_posted' ? 'Faculty Posted' : 'Student Shared'}
                      </Badge>
                      <span className="text-[11px] text-navy-400">{formatShortDate(a.deadline)}</span>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold">{a.title}</p>
                  </div>
                ))}
              </div>
            </SurfaceCard>

            <SurfaceCard className="lg:col-span-1">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                  <FileText className="h-4 w-4 text-campusGreen" /> Recent Notes & Resources
                </h2>
                <Link to="/academics?tab=resources" className="text-xs font-medium text-amber-600 hover:underline dark:text-amber">
                  Library
                </Link>
              </div>
              <div className="space-y-2.5">
                {recentResources.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60"
                  >
                    <div className="text-xs font-semibold">{r.title}</div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-navy-400">
                      <span>{r.uploadedByName}</span>
                      <span>★ {r.rating} • {r.downloads} downloads</span>
                    </div>
                  </div>
                ))}
              </div>
            </SurfaceCard>

            <SurfaceCard className="lg:col-span-1">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                  <Bell className="h-4 w-4 text-navy dark:text-amber" /> Campus Feed & Alerts
                </h2>
                <Link to="/events" className="text-xs font-medium text-amber-600 hover:underline dark:text-amber">
                  Events
                </Link>
              </div>
              <div className="space-y-2.5">
                {upcomingEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60"
                  >
                    <div className="flex items-center justify-between text-[11px] text-campusGreen">
                      <span className="font-semibold">{ev.clubName}</span>
                      <span>{formatShortDate(ev.dateTime)}</span>
                    </div>
                    <div className="mt-1 text-xs font-semibold">{ev.title}</div>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          </div>

          {/* Row 3: ShareSpace & Student Discussions */}
          <div className="grid gap-5 lg:grid-cols-2">
            <SurfaceCard>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                  <Compass className="h-4 w-4 text-campusGreen" /> ShareSpace Highlights
                </h2>
                <Link to="/sharespace" className="text-xs font-medium text-amber-600 hover:underline dark:text-amber">
                  Browse all
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentShare.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60"
                  >
                    <Badge tone="green">{item.mode.toUpperCase()}</Badge>
                    <div className="mt-1.5 text-xs font-semibold line-clamp-1">{item.title}</div>
                    <div className="mt-1 text-[11px] text-navy-400">
                      {item.priceInr === 0 ? 'Free / Borrow' : formatCurrencyInr(item.priceInr)} • {item.ownerName}
                    </div>
                  </div>
                ))}
              </div>
            </SurfaceCard>

            <SurfaceCard>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                  <CalendarDays className="h-4 w-4 text-amber" /> Active Discussions
                </h2>
                <Link to="/community" className="text-xs font-medium text-amber-600 hover:underline dark:text-amber">
                  Join discussion
                </Link>
              </div>
              <div className="space-y-2.5">
                {recentPosts.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-navy/10 bg-ivory p-3 dark:border-ivory/10 dark:bg-navy-900/60"
                  >
                    <div className="flex items-center justify-between text-[11px] text-navy-400">
                      <span>{p.authorDisplayName}</span>
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-campusGreen" /> {p.comments.length} replies
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold line-clamp-1">{p.title}</p>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          </div>
        </>
      )}
    </PageTransition>
  );
};
