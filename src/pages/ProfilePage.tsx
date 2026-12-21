import React, { useMemo, useState } from 'react';
import { Building2, CheckCircle2, FileCheck2, ShieldAlert, UserCog } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatRoleLabel, hasCampusAccess } from '@/lib/utils';
import type { UserRole } from '@/types/campus';

const REQUESTABLE_ROLES: UserRole[] = [
  'student',
  'senior',
  'class_representative',
  'club_coordinator',
  'faculty',
  'principal',
  'canteen_owner',
  'delivery_employee',
];

export const ProfilePage: React.FC = () => {
  const { currentUser, activeCollege, state, submitVerificationRequest, resetDemoData, isDemoMode } = useCampus();

  const [collegeId, setCollegeId] = useState(currentUser?.collegeId ?? state.colleges[0]?.id ?? '');
  const branchesForCollege = useMemo(
    () => state.branches.filter((b) => b.collegeId === collegeId),
    [collegeId, state.branches],
  );
  const semestersForCollege = useMemo(
    () => state.semesters.filter((s) => s.collegeId === collegeId),
    [collegeId, state.semesters],
  );

  const [branchId, setBranchId] = useState(currentUser?.branchId ?? branchesForCollege[0]?.id ?? '');
  const [semesterId, setSemesterId] = useState(currentUser?.semesterId ?? semestersForCollege[0]?.id ?? '');

  const divisionsForSelection = useMemo(
    () =>
      state.divisions.filter(
        (d) => d.collegeId === collegeId && (!branchId || d.branchId === branchId),
      ),
    [branchId, collegeId, state.divisions],
  );

  const [divisionId, setDivisionId] = useState(
    currentUser?.divisionId ?? divisionsForSelection[0]?.id ?? '',
  );
  const [requestedRole, setRequestedRole] = useState<UserRole>('student');
  const [documentRef, setDocumentRef] = useState('');
  const [notes, setNotes] = useState('');

  if (!currentUser) return null;

  const myRequests = state.verificationRequests.filter((r) => r.userId === currentUser.id);

  const hasAccess = hasCampusAccess(currentUser);
  const statusTone =
    hasAccess
      ? 'green'
      : currentUser.verificationStatus === 'verification_pending'
        ? 'amber'
        : currentUser.verificationStatus === 'rejected' || currentUser.verificationStatus === 'suspended'
          ? 'red'
          : 'slate';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitVerificationRequest({
      collegeId,
      branchId: branchId || branchesForCollege[0]?.id || '',
      semesterId: semesterId || semestersForCollege[0]?.id || '',
      divisionId: divisionId || divisionsForSelection[0]?.id || '',
      requestedRole,
      documentRef: requestedRole === 'student' ? undefined : documentRef,
      notes,
    });
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Profile, College Affiliation & Verification</h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            Students choose their campus without uploading proof. All other campus roles require proof and moderator approval.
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
            Student affiliation grants student access without identity proof. Every other role stays pending until a Moderator or Super Admin reviews the submitted proof.
            </p>
          </div>
        </SurfaceCard>

        {/* College Affiliation & Verification Form */}
        <SurfaceCard className="lg:col-span-7">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold">
            <Building2 className="h-4 w-4 text-amber" /> Student Affiliation & Role Verification
          </h2>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Select College</label>
              <select
                value={collegeId}
                onChange={(e) => {
                  const nextCol = e.target.value;
                  setCollegeId(nextCol);
                  const firstBranch = state.branches.find((b) => b.collegeId === nextCol)?.id ?? '';
                  const firstSem = state.semesters.find((s) => s.collegeId === nextCol)?.id ?? '';
                  setBranchId(firstBranch);
                  setSemesterId(firstSem);
                  setDivisionId(
                    state.divisions.find(
                      (d) => d.collegeId === nextCol && d.branchId === firstBranch,
                    )?.id ?? '',
                  );
                }}
                required
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900"
              >
                {state.colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortName} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Branch / Department</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                required
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900"
              >
                {branchesForCollege.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Semester</label>
              <select
                value={semesterId}
                onChange={(e) => setSemesterId(e.target.value)}
                required
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900"
              >
                {semestersForCollege.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Division (NMIET FE A–P supported)</label>
              <select
                value={divisionId}
                onChange={(e) => setDivisionId(e.target.value)}
                required
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900"
              >
                {divisionsForSelection.map((d) => (
                  <option key={d.id} value={d.id}>
                    Division {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Choose your campus role</label>
              <select
                value={requestedRole}
                onChange={(e) => setRequestedRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900"
              >
                {REQUESTABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {formatRoleLabel(r)}
                  </option>
                ))}
              </select>
            </div>

            {requestedRole !== 'student' && (
              <>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold">Role proof reference (required)</label>
                  <input
                    type="text"
                    value={documentRef}
                    onChange={(e) => setDocumentRef(e.target.value)}
                    placeholder="e.g. Staff ID, appointment letter, CR authorization"
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900"
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold">Notes for Moderator</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enrollment number or department note"
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-ivory hover:bg-navy-600 dark:bg-amber dark:text-navy-900"
              >
                <FileCheck2 className="h-4 w-4" />
                {requestedRole === 'student' ? 'Save Student Affiliation' : 'Submit Role Proof for Approval'}
              </button>
            </div>
          </form>

          {myRequests.length > 0 && (
            <div className="mt-6 border-t border-navy/10 pt-4 dark:border-ivory/10">
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-400">
                <UserCog className="h-3.5 w-3.5" /> Verification History
              </h3>
              <div className="space-y-2">
                {myRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between rounded-xl border border-navy/10 bg-ivory px-3 py-2 text-xs dark:border-ivory/10 dark:bg-navy-900/60"
                  >
                    <div>
                      <span className="font-semibold">{formatRoleLabel(req.requestedRole)}</span> •{' '}
                      <span className="font-mono">{req.documentRef}</span>
                    </div>
                    <Badge
                      tone={
                        req.status === 'verified'
                          ? 'green'
                          : req.status === 'rejected'
                            ? 'red'
                            : 'amber'
                      }
                    >
                      {req.status.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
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
            { s: 'Role pending', d: 'Proof for non-student roles is queued for Moderator review.' },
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
