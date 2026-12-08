import React from 'react';
import { Award, CalendarDays, MapPin, Users } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatShortDate, hasAnyRole } from '@/lib/utils';

export const EventsClubsPage: React.FC = () => {
  const { currentUser, state, toggleEventRegistration, toggleClubMembership } = useCampus();
  const collegeId = currentUser?.collegeId;
  const isVerified = currentUser?.verificationStatus === 'verified';
  const isCoordinator = currentUser
    ? hasAnyRole(currentUser.roles, ['club_coordinator', 'super_admin'])
    : false;

  if (!isVerified || !collegeId) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-6 w-6 text-amber" />}
        title="Events & Clubs Locked"
        description="Verify your college membership to register for campus events and join technical or cultural clubs."
      />
    );
  }

  const events = state.events.filter((e) => e.collegeId === collegeId);
  const clubs = state.clubs.filter((c) => c.collegeId === collegeId);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold">Events & Clubs</h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            Discover workshops, club drives, attendance certificates, and membership requests.
          </p>
        </div>
        {isCoordinator && <Badge tone="amber">Club Coordinator Access Enabled</Badge>}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {events.map((ev) => (
          <SurfaceCard key={ev.id} interactive className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="green">{ev.clubName}</Badge>
              {ev.certificateAvailable && (
                <Badge tone="amber">
                  <Award className="h-3 w-3" /> Certificate
                </Badge>
              )}
            </div>
            <h2 className="font-display text-lg font-bold">{ev.title}</h2>
            <p className="text-xs text-navy-500 dark:text-campusSlate-200">{ev.description}</p>
            <div className="flex flex-wrap gap-4 text-xs text-navy-400">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" /> {formatShortDate(ev.dateTime)}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {ev.venue}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> {ev.registeredCount}/{ev.capacity} registered
              </span>
            </div>
            <button
              type="button"
              onClick={() => toggleEventRegistration(ev.id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold ${
                ev.isRegistered
                  ? 'border border-campusGreen text-campusGreen'
                  : 'bg-navy text-ivory dark:bg-amber dark:text-navy-900'
              }`}
            >
              {ev.isRegistered ? 'Registered (Cancel Seat)' : 'Register for Event'}
            </button>
          </SurfaceCard>
        ))}
      </div>

      <div>
        <h2 className="mb-3 font-display text-lg font-bold">Campus Clubs</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {clubs.map((clb) => (
            <SurfaceCard key={clb.id} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Badge tone="navy">{clb.category}</Badge>
                <span className="text-xs text-navy-400">{clb.memberCount} members</span>
              </div>
              <h3 className="font-display text-base font-bold">{clb.name}</h3>
              <p className="text-xs text-navy-500 dark:text-campusSlate-200">{clb.description}</p>
              <div className="flex items-center justify-between pt-2 text-xs">
                <span className="text-navy-400">Coordinator: {clb.coordinatorName}</span>
                <button
                  type="button"
                  onClick={() => toggleClubMembership(clb.id)}
                  className={`rounded-xl px-3 py-1.5 font-semibold ${
                    clb.joined
                      ? 'bg-campusGreen/15 text-campusGreen'
                      : 'bg-navy text-ivory dark:bg-amber dark:text-navy-900'
                  }`}
                >
                  {clb.joined ? 'Member (Leave)' : 'Request to Join'}
                </button>
              </div>
            </SurfaceCard>
          ))}
        </div>
      </div>
    </PageTransition>
  );
};
