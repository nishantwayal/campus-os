import React from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatRoleLabel, hasCampusAccess } from '@/lib/utils';

export const ProfilePage: React.FC = () => {
  const { currentUser, activeCollege, state, resetDemoData, isDemoMode } = useCampus();

  if (!currentUser) return null;

  const hasAccess = hasCampusAccess(currentUser);
  const statusTone =
    hasAccess
      ? 'green'
      : currentUser.verificationStatus === 'verification_pending'
        ? 'amber'
        : currentUser.verificationStatus === 'rejected' || currentUser.verificationStatus === 'suspended'
          ? 'red'
          : 'slate';

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Profile, College Affiliation & Verification</h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            Student account details are captured at signup. Other campus positions require Super Admin approval.
          </p>
        </div>
        {isDemoMode && (
          <button
            type="button"
            onClick={resetDemoData}
            className="rounded-xl border border-navy/15 px-3 py-1.5 text-xs font-semibold hover:bg-navy/5 dark:border-ivory/15"
          >
            Reset Demo Data
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Identity Summary */}
        <SurfaceCard className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy font-display text-lg font-bold text-ivory dark:bg-amber dark:text-navy-900">
                {currentUser.fullName.charAt(0)}
              </div>
              <div>
                <h2 className="font-display text-base font-bold">{currentUser.fullName}</h2>
                <p className="text-xs text-navy-400 dark:text-campusSlate-300">{currentUser.email}</p>
              </div>
            </div>
            <Badge tone={statusTone}>
              {hasAccess && currentUser.verificationStatus !== 'verified'
                ? 'Student access'
                : currentUser.verificationStatus.replace('_', ' ')}
            </Badge>
          </div>

          <div className="space-y-2 rounded-xl border border-navy/10 bg-ivory p-3.5 text-xs dark:border-ivory/10 dark:bg-navy-900/60">
            <div className="flex items-center justify-between">
              <span className="text-navy-400">Affiliated College</span>
              <span className="font-semibold">{activeCollege?.shortName ?? 'Not affiliated'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-navy-400">Section / Batch</span>
              <span className="font-semibold">
                {currentUser.divisionId ? state.divisions.find((d) => d.id === currentUser.divisionId)?.name ?? 'Assigned' : 'Not assigned'}
                {currentUser.academicYear ? ` / Year ${currentUser.academicYear}` : ''}
                {currentUser.batch ? ` / ${currentUser.batch}` : ''}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-navy-400">Enrollment / Staff ID</span>
              <span className="font-mono">{currentUser.enrollmentNo ?? 'Pending'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-navy-400">Authorized Roles</span>
              <div className="flex flex-wrap justify-end gap-1">
                {currentUser.roles.map((r) => (
                  <Badge key={r} tone="navy">
                    {formatRoleLabel(r)}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-campusGreen/20 bg-campusGreen/5 p-3 text-xs text-campusGreen-600 dark:text-campusGreen-300">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-4 w-4" /> Security Guarantee
            </div>
            <p className="mt-1">
              Student details are collected during account creation. Non-student positions are requested at signup and only become available after Super Admin approval.
            </p>
          </div>
        </SurfaceCard>

        <SurfaceCard className="space-y-3 lg:col-span-7">
          <h2 className="font-display text-base font-bold">Your campus workspace</h2>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            {currentUser.roles.includes('student')
              ? 'Your student tools and timetable are available from the navigation.'
              : 'Your requested position and approval status are shown here. Role requests are handled during signup, not from the student profile.'}
          </p>
          {currentUser.requestedRole && !currentUser.roles.includes(currentUser.requestedRole) && (
            <Badge tone={currentUser.verificationStatus === 'rejected' ? 'red' : 'amber'}>
              {formatRoleLabel(currentUser.requestedRole)} — {currentUser.verificationStatus.replace('_', ' ')}
            </Badge>
          )}
        </SurfaceCard>
      </div>

      {/* Campus access and role verification states */}
      <SurfaceCard>
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-400">
          <ShieldAlert className="h-4 w-4 text-amber" /> Campus Verification States
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-5">
          {[
            { s: 'Student access', d: 'Choose your college and program. No student proof or review is required.' },
            { s: 'Role pending', d: 'Proof for non-student roles is queued for Super Admin review.' },
            { s: 'Verified role', d: 'Approved campus role with its permissions.' },
            { s: 'Rejected', d: 'Role proof was rejected; you can submit a new request.' },
            { s: 'Suspended', d: 'Campus access is restricted by a Moderator or Admin.' },
          ].map((item) => (
            <div key={item.s} className="rounded-xl border border-navy/10 bg-ivory p-3 text-xs dark:border-ivory/10 dark:bg-navy-900/60">
              <div className="font-semibold">{item.s}</div>
              <div className="mt-1 text-[11px] text-navy-400 dark:text-campusSlate-300">{item.d}</div>
            </div>
          ))}
        </div>
      </SurfaceCard>
    </PageTransition>
  );
};
