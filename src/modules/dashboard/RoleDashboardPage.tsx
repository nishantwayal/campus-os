import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarClock, CalendarDays, ClipboardCheck, GraduationCap, LifeBuoy, Package, ShieldCheck, UtensilsCrossed, Users } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatRoleLabel } from '@/lib/utils';
import type { UserRole } from '@/types/campus';

const WORKSPACE_LINKS: Partial<Record<UserRole, { label: string; description: string; route: string; icon: React.ElementType }[]>> = {
  student: [
    { label: 'Academic Hub', description: 'Assignments, notes, and learning resources.', route: '/academics', icon: BookOpen },
    { label: 'Class timetable', description: 'See your section schedule and attendance.', route: '/timetable', icon: CalendarClock },
    { label: 'ShareSpace', description: 'Borrow, share, or list campus resources.', route: '/sharespace', icon: Package },
    { label: 'Food Express', description: 'Order from the campus canteen.', route: '/food-express', icon: UtensilsCrossed },
    { label: 'Campus community', description: 'Join discussions and connect with students.', route: '/community', icon: Users },
    { label: 'Events & clubs', description: 'Explore campus activities and events.', route: '/events', icon: CalendarDays },
  ],
  senior: [
    { label: 'Mentor students', description: 'Manage mentorship requests and availability.', route: '/senior-connect', icon: GraduationCap },
    { label: 'Campus community', description: 'Join discussions and connect with students.', route: '/community', icon: Users },
    { label: 'Events & clubs', description: 'Explore campus events and activities.', route: '/events', icon: CalendarDays },
  ],
  faculty: [
    { label: 'Academic Hub', description: 'Manage assignments, submissions, and learning resources.', route: '/academics', icon: BookOpen },
    { label: 'Lecture attendance', description: 'Take geo-verified attendance and manage post-lecture surveys by section.', route: '/attendance', icon: ClipboardCheck },
    { label: 'Class timetable', description: 'View and import section schedules.', route: '/timetable', icon: CalendarClock },
    { label: 'Campus helpdesk', description: 'Follow campus issues and requests.', route: '/helpdesk', icon: LifeBuoy },
  ],
  class_representative: [
    { label: 'Section timetable', description: 'View and verify your class schedule.', route: '/timetable', icon: CalendarClock },
    { label: 'Academic Hub', description: 'Share class resources and track academic activity.', route: '/academics', icon: BookOpen },
    { label: 'Class community', description: 'Coordinate with students in campus groups.', route: '/community', icon: Users },
  ],
  club_coordinator: [
    { label: 'Events & clubs', description: 'Coordinate club activity and campus events.', route: '/events', icon: CalendarDays },
    { label: 'Campus community', description: 'Connect with club members and students.', route: '/community', icon: Users },
    { label: 'Campus helpdesk', description: 'Follow campus issues and requests.', route: '/helpdesk', icon: LifeBuoy },
  ],
  canteen_owner: [
    { label: 'Canteen operations', description: 'Manage menu, incoming orders, and kitchen workflow.', route: '/food-express', icon: UtensilsCrossed },
    { label: 'Campus helpdesk', description: 'Follow canteen and campus service issues.', route: '/helpdesk', icon: LifeBuoy },
  ],
  canteen_employee: [
    { label: 'Kitchen orders', description: 'Review and update active canteen orders.', route: '/food-express', icon: UtensilsCrossed },
    { label: 'Campus helpdesk', description: 'Follow campus service issues.', route: '/helpdesk', icon: LifeBuoy },
  ],
  delivery_employee: [
    { label: 'Delivery queue', description: 'Manage assigned deliveries and verify handoffs.', route: '/food-express', icon: Package },
    { label: 'Campus helpdesk', description: 'Follow campus service issues.', route: '/helpdesk', icon: LifeBuoy },
  ],
  moderator: [
    { label: 'Administration', description: 'Review verification requests and reported content.', route: '/admin', icon: ShieldCheck },
    { label: 'Campus helpdesk', description: 'Review campus support requests.', route: '/helpdesk', icon: LifeBuoy },
  ],
  principal: [
    { label: 'Attendance reports', description: 'Review lecture attendance and feedback across your college.', route: '/attendance', icon: ClipboardCheck },
    { label: 'Academic overview', description: 'Review academic activity and campus resources.', route: '/academics', icon: BookOpen },
    { label: 'Timetables', description: 'Review schedules by section and batch.', route: '/timetable', icon: CalendarClock },
    { label: 'Campus events', description: 'Review events and student activities.', route: '/events', icon: CalendarDays },
    { label: 'Campus helpdesk', description: 'Follow campus service issues.', route: '/helpdesk', icon: LifeBuoy },
  ],
  hod: [
    { label: 'Department attendance', description: 'Review section attendance and lecture feedback reports.', route: '/attendance', icon: ClipboardCheck },
    { label: 'Academic overview', description: 'Review department activity and learning resources.', route: '/academics', icon: BookOpen },
    { label: 'Class timetable', description: 'Review schedules by section and batch.', route: '/timetable', icon: CalendarClock },
  ],
  super_admin: [
    { label: 'Administration', description: 'Manage campus verification, roles, and governance.', route: '/admin', icon: ShieldCheck },
    { label: 'Attendance governance', description: 'Configure campus geofences and review university-wide reports.', route: '/attendance', icon: ClipboardCheck },
    { label: 'Academic Hub', description: 'Review campus academics and resources.', route: '/academics', icon: BookOpen },
    { label: 'Campus helpdesk', description: 'Follow campus support requests.', route: '/helpdesk', icon: LifeBuoy },
  ],
};

export const RoleDashboardPage: React.FC<{ roleOverride?: UserRole; previewOnly?: boolean }> = ({
  roleOverride,
  previewOnly = false,
}) => {
  const { activeRole, currentUser } = useCampus();
  const role = roleOverride ?? activeRole;
  const links = WORKSPACE_LINKS[role] ?? WORKSPACE_LINKS.student ?? [];

  return (
    <PageTransition className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
          {formatRoleLabel(role)} workspace{previewOnly ? ' preview' : ''}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">
          Welcome, {currentUser?.fullName.split(' ')[0] ?? 'there'}
        </h1>
        <p className="mt-1 text-sm text-navy-400 dark:text-campusSlate-300">
          {previewOnly
            ? 'Preview only. This does not switch accounts or grant the selected role’s permissions.'
            : 'Your workspace is organized around the tools and responsibilities for your approved role.'}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {links.map(({ label, description, route, icon: Icon }) =>
          previewOnly ? (
            <div key={route} className="h-full">
              <SurfaceCard className="h-full">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber/15 text-amber-700 dark:text-amber-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 font-display text-base font-bold">{label}</h2>
                <p className="mt-1 text-xs leading-relaxed text-navy-400 dark:text-campusSlate-300">{description}</p>
              </SurfaceCard>
            </div>
          ) : (
          <Link key={route} to={route} className="group">
            <SurfaceCard className="h-full transition group-hover:-translate-y-0.5 group-hover:border-amber/40">
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber/15 text-amber-700 dark:text-amber-300">
                  <Icon className="h-5 w-5" />
                </div>
                <ArrowRight className="h-4 w-4 text-navy-300 transition group-hover:translate-x-1 group-hover:text-amber" />
              </div>
              <h2 className="mt-4 font-display text-base font-bold">{label}</h2>
              <p className="mt-1 text-xs leading-relaxed text-navy-400 dark:text-campusSlate-300">{description}</p>
            </SurfaceCard>
          </Link>
          ),
        )}
      </div>
    </PageTransition>
  );
};
