import React from 'react';
import { Clock3, LogOut, ShieldCheck } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatRoleLabel } from '@/lib/utils';

export const PendingRolePage: React.FC = () => {
  const { currentUser, state, logout } = useCampus();
  const request = state.verificationRequests.find((item) => item.userId === currentUser?.id);
  const role = request?.requestedRole ?? currentUser?.requestedRole;

  return (
    <main className="flex min-h-screen items-center justify-center bg-ivory px-4 py-10 text-navy dark:bg-[#0D1523] dark:text-ivory">
      <PageTransition className="w-full max-w-xl">
        <SurfaceCard className="space-y-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber/15 text-amber-700 dark:text-amber-300">
            {request?.status === 'rejected' ? <ShieldCheck className="h-6 w-6" /> : <Clock3 className="h-6 w-6" />}
          </div>
          <div>
            <Badge tone={request?.status === 'rejected' ? 'red' : 'amber'}>
              {request?.status === 'rejected' ? 'Request needs attention' : 'Awaiting approval'}
            </Badge>
            <h1 className="mt-3 font-display text-2xl font-bold">
              Hi {currentUser?.fullName.split(' ')[0]}, your {role ? formatRoleLabel(role) : 'campus role'} request is under review
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-navy-400 dark:text-campusSlate-300">
              {request?.status === 'rejected'
                ? 'Your request was not approved. Contact the Super Admin for next steps. Student pages are not available for this account.'
                : 'This account is not a student account, so student pages are not available. The Super Admin must approve your role before your dedicated workspace is enabled.'}
            </p>
          </div>
          {request && (
            <div className="rounded-xl border border-navy/10 bg-ivory p-4 text-sm dark:border-ivory/10 dark:bg-navy-900/60">
              <div><span className="text-navy-400">Requested position:</span> <strong>{formatRoleLabel(request.requestedRole)}</strong></div>
              <div className="mt-1"><span className="text-navy-400">Submitted:</span> {new Date(request.submittedAt).toLocaleDateString()}</div>
              {request.notes && <div className="mt-2"><span className="text-navy-400">Admin note:</span> {request.notes}</div>}
            </div>
          )}
          <p className="text-xs text-navy-400 dark:text-campusSlate-300">
            Once approved, sign in again and you’ll be taken to your role’s workspace.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 rounded-xl border border-navy/15 px-4 py-2 text-sm font-semibold hover:bg-navy/5 dark:border-ivory/15 dark:hover:bg-ivory/5"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </SurfaceCard>
      </PageTransition>
    </main>
  );
};
