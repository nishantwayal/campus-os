import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  FileWarning,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, EmptyState, PageTransition, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { RoleDashboardPage } from '@/modules/dashboard/RoleDashboardPage';
import { FeDirectoryPanel } from '@/modules/administration/FeDirectoryPanel';
import { supabase } from '@/lib/supabase';
import { formatRelativeTime, formatRoleLabel, hasAnyRole, hasCampusAccess } from '@/lib/utils';
import type { UserRole, VerificationStatus } from '@/types/campus';

const ALL_ROLES: UserRole[] = [
  'student',
  'senior',
  'faculty',
  'class_representative',
  'club_coordinator',
  'canteen_owner',
  'canteen_employee',
  'delivery_employee',
  'moderator',
  'hod',
  'principal',
  'super_admin',
];

export const AdministrationPage: React.FC = () => {
  const {
    currentUser,
    state,
    pushToast,
    reviewVerificationRequest,
    createCollege,
    updateCollegeThreshold,
    assignUserRole,
    revokeUserRole,
    updateUserVerificationStatus,
  } = useCampus();

  const isSuperAdmin = currentUser ? hasAnyRole(currentUser.roles, ['super_admin']) : false;
  const isModerator = currentUser ? hasAnyRole(currentUser.roles, ['moderator', 'super_admin']) : false;

  const [tab, setTab] = useState<'verifications' | 'users' | 'colleges' | 'moderation' | 'audit' | 'previews' | 'directory'>('verifications');
  const [colName, setColName] = useState('');
  const [colShort, setColShort] = useState('');
  const [colCity, setColCity] = useState('');
  const [colState, setColState] = useState('Maharashtra');
  const [colDomain, setColDomain] = useState('');
  const [selectedRoleMap, setSelectedRoleMap] = useState<Record<string, UserRole>>({});
  const [selectedDepartmentMap, setSelectedDepartmentMap] = useState<Record<string, string>>({});
  const [roleBranches, setRoleBranches] = useState(state.branches);
  const [previewRole, setPreviewRole] = useState<UserRole>('student');

  useEffect(() => {
    if (!supabase || !isSuperAdmin) {
      setRoleBranches(state.branches);
      return;
    }
    let active = true;
    void supabase.from('branches').select('id,college_id,code,name').then(({ data, error }) => {
      if (!active) return;
      if (error) {
        pushToast({ type: 'error', title: 'Could not load departments', description: error.message });
        return;
      }
      setRoleBranches((data ?? []).map((branch) => ({
        id: branch.id,
        collegeId: branch.college_id,
        code: branch.code,
        name: branch.name,
      })));
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, pushToast, state.branches]);

  if (!isModerator) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-6 w-6 text-red-600" />}
        title="403 — Administration Access Denied"
        description="This portal is restricted to verified Campus Moderators and Super Administrators. Role authorization is enforced beyond UI navigation."
      />
    );
  }

  const reportedPosts = state.communityPosts.filter((p) => p.isReported);
  const reportedListings = state.shareListings.filter((l) => l.isReported);
  const reportedResources = state.resources.filter((r) => r.isReported);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold">
            <ShieldCheck className="h-6 w-6 text-amber" /> Administration Portal
          </h1>
          <p className="text-sm text-navy-400 dark:text-campusSlate-300">
            {isSuperAdmin ? 'Platform Super Admin Governance' : 'Campus Moderator Portal'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'verifications', label: `Verifications (${state.verificationRequests.filter((r) => r.status === 'verification_pending').length})` },
            { id: 'users', label: 'Users & Roles' },
            { id: 'directory', label: 'FE Roster & Directory' },
            ...(isSuperAdmin ? [{ id: 'colleges', label: 'Colleges' }] : []),
            ...(isSuperAdmin ? [{ id: 'previews', label: 'Workspace Previews' }] : []),
            { id: 'moderation', label: `Reports (${reportedPosts.length + reportedListings.length + reportedResources.length})` },
            { id: 'audit', label: 'Audit Logs' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                tab === t.id
                  ? 'bg-navy text-ivory dark:bg-amber dark:text-navy-900'
                  : 'bg-ivory-50 dark:bg-navy-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* VERIFICATIONS */}
      {tab === 'verifications' && (
        <div className="space-y-3">
          {state.verificationRequests.map((req) => (
            <SurfaceCard key={req.id} className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold">{req.userName}</span>
                  <Badge tone="navy">{formatRoleLabel(req.requestedRole)}</Badge>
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
                <div className="text-navy-400">
                  {req.userEmail} • Proof: <span className="font-mono">{req.documentRef}</span>
                </div>
                {req.notes && <div>Notes: {req.notes}</div>}
              </div>

              {req.status === 'verification_pending' && isSuperAdmin && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => reviewVerificationRequest(req.id, 'verified')}
                    className="inline-flex items-center gap-1 rounded-xl bg-campusGreen px-3 py-1.5 text-xs font-semibold text-ivory"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewVerificationRequest(req.id, 'rejected', 'Invalid college proof')}
                    className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-ivory"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              )}
              {req.status === 'verification_pending' && !isSuperAdmin && (
                <span className="text-xs text-amber-700 dark:text-amber-300">Awaiting Super Admin approval</span>
              )}
            </SurfaceCard>
          ))}
        </div>
      )}

      {/* USERS & ROLES */}
      {tab === 'users' && (
        <div className="space-y-3">
          {state.users.map((u) => (
            <SurfaceCard key={u.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-amber" />
                    <span className="font-display text-sm font-bold">{u.fullName}</span>
                    <Badge
                      tone={
                        hasCampusAccess(u)
                          ? 'green'
                          : u.verificationStatus === 'suspended' || u.verificationStatus === 'rejected'
                            ? 'red'
                            : 'amber'
                      }
                    >
                      {hasCampusAccess(u) && u.verificationStatus !== 'verified'
                        ? 'student access'
                        : u.verificationStatus}
                    </Badge>
                  </div>
                  <div className="text-xs text-navy-400">
                    {u.email} • College: {state.colleges.find((c) => c.id === u.collegeId)?.shortName ?? 'None'}
                  </div>
                </div>
                <select
                  value={u.verificationStatus}
                  onChange={(e) => updateUserVerificationStatus(u.id, e.target.value as VerificationStatus)}
                  className="rounded-xl border border-navy/15 bg-ivory px-2.5 py-1.5 text-xs dark:border-ivory/15 dark:bg-navy-900"
                >
                  <option value="unverified">unverified</option>
                  <option value="verification_pending">verification_pending</option>
                  <option value="verified">verified</option>
                  <option value="rejected">rejected</option>
                  <option value="suspended">suspended</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {u.roles.map((r) => (
                  <span
                    key={r}
                    className="inline-flex items-center gap-1 rounded-full bg-navy/10 px-2.5 py-1 text-xs font-medium dark:bg-ivory/10"
                  >
                    {formatRoleLabel(r)}
                    {isSuperAdmin && u.roles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => revokeUserRole(u.id, r)}
                        className="ml-1 text-red-600 hover:font-bold"
                        aria-label={`Revoke ${r}`}
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
                {isSuperAdmin && (
                  <div className="ml-auto flex flex-wrap items-center gap-1.5">
                    <select
                      value={selectedRoleMap[u.id] ?? 'senior'}
                      onChange={(e) =>
                        setSelectedRoleMap((p) => ({ ...p, [u.id]: e.target.value as UserRole }))
                      }
                      className="rounded-lg border border-navy/15 bg-ivory px-2 py-1 text-xs dark:bg-navy-900"
                    >
                      {ALL_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {formatRoleLabel(r)}
                        </option>
                      ))}
                    </select>
                    {(selectedRoleMap[u.id] ?? 'senior') === 'hod' && (
                      <select
                        aria-label={`Department for ${u.fullName}`}
                        value={selectedDepartmentMap[u.id] ?? u.departmentBranchId ?? u.branchId ?? ''}
                        onChange={(e) => setSelectedDepartmentMap((previous) => ({ ...previous, [u.id]: e.target.value }))}
                        className="rounded-lg border border-navy/15 bg-ivory px-2 py-1 text-xs dark:bg-navy-900"
                      >
                        <option value="">Select department</option>
                        {roleBranches.filter((branch) => branch.collegeId === u.collegeId).map((branch) => (
                          <option key={branch.id} value={branch.id}>{branch.name}</option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => assignUserRole(
                        u.id,
                        selectedRoleMap[u.id] ?? 'senior',
                        selectedDepartmentMap[u.id] ?? u.departmentBranchId ?? u.branchId ?? undefined,
                      )}
                      className="rounded-lg bg-navy px-2.5 py-1 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
                    >
                      + Grant Role
                    </button>
                  </div>
                )}
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}

      {tab === 'previews' && isSuperAdmin && (
        <div className="space-y-4">
          <SurfaceCard className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold">Preview role workspaces</h2>
              <p className="mt-1 text-xs text-navy-400 dark:text-campusSlate-300">
                Read-only dashboard preview; this does not change your permissions or impersonate a user.
              </p>
            </div>
            <select
              aria-label="Choose workspace preview"
              value={previewRole}
              onChange={(e) => setPreviewRole(e.target.value as UserRole)}
              className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-sm dark:border-ivory/15 dark:bg-navy-900"
            >
              {ALL_ROLES.map((role) => <option key={role} value={role}>{formatRoleLabel(role)}</option>)}
            </select>
          </SurfaceCard>
          <RoleDashboardPage roleOverride={previewRole} previewOnly />
        </div>
      )}

      {/* MULTI-COLLEGE MANAGEMENT */}
      {tab === 'colleges' && isSuperAdmin && (
        <div className="grid gap-6 lg:grid-cols-12">
          <SurfaceCard className="space-y-3 lg:col-span-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold">
              <Building2 className="h-4 w-4 text-amber" /> Onboard New College
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createCollege({
                  name: colName,
                  shortName: colShort,
                  slug: colShort.toLowerCase().replace(/\s+/g, '-'),
                  city: colCity,
                  state: colState,
                  domain: colDomain,
                  attendanceThreshold: 75,
                  logoColor: '#17243A',
                });
                setColName('');
                setColShort('');
                setColCity('');
                setColDomain('');
              }}
              className="space-y-2.5"
            >
              <input
                type="text"
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                placeholder="Full Institution Name"
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:bg-navy-900"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={colShort}
                  onChange={(e) => setColShort(e.target.value)}
                  placeholder="Short Code (e.g. COEP)"
                  className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:bg-navy-900"
                  required
                />
                <input
                  type="text"
                  value={colCity}
                  onChange={(e) => setColCity(e.target.value)}
                  placeholder="City"
                  className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:bg-navy-900"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={colState}
                  onChange={(e) => setColState(e.target.value)}
                  placeholder="State"
                  className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:bg-navy-900"
                  required
                />
                <input
                  type="text"
                  value={colDomain}
                  onChange={(e) => setColDomain(e.target.value)}
                  placeholder="Email domain (e.g. coep.ac.in)"
                  className="rounded-xl border border-navy/15 bg-ivory px-3 py-2 text-xs dark:bg-navy-900"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-navy py-2 text-xs font-semibold text-ivory dark:bg-amber dark:text-navy-900"
              >
                Create Isolated College Tenant
              </button>
            </form>
          </SurfaceCard>

          <div className="space-y-3 lg:col-span-7">
            {state.colleges.map((c) => (
              <SurfaceCard key={c.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-display text-sm font-bold">
                    {c.shortName} — {c.name}
                  </div>
                  <div className="text-xs text-navy-400">
                    {c.city}, {c.state} • Domain: {c.domain}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <Settings className="h-4 w-4 text-navy-400" />
                  <span>Threshold:</span>
                  <input
                    type="number"
                    min={50}
                    max={95}
                    value={c.attendanceThreshold}
                    onChange={(e) => updateCollegeThreshold(c.id, Number(e.target.value) || 75)}
                    className="w-16 rounded-lg border border-navy/15 bg-ivory px-2 py-1 text-center dark:bg-navy-900"
                  />
                  %
                </div>
              </SurfaceCard>
            ))}
          </div>
        </div>
      )}

      {/* MODERATION REPORTS */}
      {tab === 'moderation' && (
        <SurfaceCard className="space-y-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <FileWarning className="h-4 w-4 text-amber" /> Flagged Content Queue
          </h2>
          {reportedPosts.length + reportedListings.length + reportedResources.length === 0 ? (
            <p className="text-xs text-navy-400">No active content reports.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {reportedPosts.map((p) => (
                <div key={p.id} className="rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                  <strong>Community Post:</strong> {p.title} (Internal author ID: {p.authorId})
                </div>
              ))}
              {reportedListings.map((l) => (
                <div key={l.id} className="rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                  <strong>ShareSpace Listing:</strong> {l.title} (Owner: {l.ownerName})
                </div>
              ))}
              {reportedResources.map((r) => (
                <div key={r.id} className="rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                  <strong>Academic Resource:</strong> {r.title} (Uploader: {r.uploadedByName})
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      )}

      {/* FE ROSTER & DIRECTORY */}
      {tab === 'directory' && <FeDirectoryPanel />}

      {/* AUDIT LOGS */}
      {tab === 'audit' && (
        <SurfaceCard className="space-y-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <ScrollText className="h-4 w-4 text-amber" /> Immutable Governance & Security Audit Logs
          </h2>
          <div className="space-y-2">
            {state.auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy/10 bg-ivory px-3 py-2 text-xs dark:border-ivory/10 dark:bg-navy-900/60"
              >
                <div>
                  <Badge tone="navy">{log.action}</Badge>{' '}
                  <span className="ml-1 font-semibold">{log.actorName}</span> — {log.details}
                </div>
                <span className="text-[11px] text-navy-400">{formatRelativeTime(log.createdAt)}</span>
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}
    </PageTransition>
  );
};
