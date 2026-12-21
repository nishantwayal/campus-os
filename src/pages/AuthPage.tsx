import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ArrowRight, Chrome, KeyRound, Mail, Shield, Sparkles, UserCheck } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, Campus3DEmblem, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatRoleLabel } from '@/lib/utils';
import type { UserRole } from '@/types/campus';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
});

const registerSchema = z.object({
  fullName: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  enrollmentNo: z.string().trim().min(2, 'Enter your student roll number.').max(32, 'Roll number is too long.'),
  batch: z.enum(['1', '2', '3']),
  requestedRole: z.enum([
    'student',
    'senior',
    'faculty',
    'class_representative',
    'club_coordinator',
    'canteen_owner',
    'canteen_employee',
    'delivery_employee',
    'principal',
    'moderator',
  ]),
  collegeSlug: z.string().min(1),
  branchCode: z.string().min(1),
  semesterNumber: z.number().int().min(1),
  divisionName: z.string().min(1),
  roleProofRef: z.string().optional(),
}).superRefine((value, context) => {
  if (value.requestedRole !== 'student' && !value.roleProofRef?.trim()) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['roleProofRef'],
      message: 'Enter a proof reference for the requested role.',
    });
  }
});

const SIGNUP_ROLES: UserRole[] = [
  'student',
  'senior',
  'faculty',
  'class_representative',
  'club_coordinator',
  'canteen_owner',
  'canteen_employee',
  'delivery_employee',
  'principal',
  'moderator',
];

export const AuthPage: React.FC = () => {
  const {
    isDemoMode,
    isAuthReady,
    isPasswordRecovery,
    currentUser,
    state,
    loginWithEmail,
    loginWithGoogle,
    resendEmailConfirmation,
    sendPasswordReset,
    updatePassword,
    registerAccount,
    switchDemoPersona,
    pushToast,
  } = useCampus();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [fullName, setFullName] = useState('');
  const [enrollmentNo, setEnrollmentNo] = useState('');
  const [studentBatch, setStudentBatch] = useState<'1' | '2' | '3'>('1');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [collegeSlug, setCollegeSlug] = useState('nmiet');
  const [branchCode, setBranchCode] = useState('FE');
  const [semesterNumber, setSemesterNumber] = useState(1);
  const [divisionName, setDivisionName] = useState('A');
  const [roleProofRef, setRoleProofRef] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isPasswordRecovery) {
      setPassword('');
      setConfirmPassword('');
      setError(null);
      setMode('reset');
    }
  }, [isPasswordRecovery]);

  useEffect(() => {
    if (isAuthReady && currentUser && !isPasswordRecovery && mode !== 'reset') {
      navigate('/', { replace: true });
    }
  }, [currentUser, isAuthReady, isPasswordRecovery, mode, navigate]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await loginWithGoogle();
      if (!result.ok) setError(result.error ?? 'Google sign-in failed.');
    } catch {
      setError('Google sign-in could not be completed. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!confirmationEmail) return;
    setError(null);
    setBusy(true);
    try {
      const result = await resendEmailConfirmation(confirmationEmail);
      if (!result.ok) {
        setError(result.error ?? 'Could not resend the confirmation email.');
        return;
      }
      pushToast({
        type: 'success',
        title: 'Confirmation email sent',
        description: `Check the inbox and spam folder for ${confirmationEmail}.`,
      });
    } catch {
      setError('Could not resend the confirmation email. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'forgot') {
      const parsedEmail = z.string().email('Enter a valid registered email address.').safeParse(email);
      if (!parsedEmail.success) {
        setError(parsedEmail.error.issues[0]?.message ?? 'Enter your registered email address.');
        return;
      }
      if (isDemoMode) {
        pushToast({
          type: 'info',
          title: 'Password reset unavailable',
          description: 'Demo Mode has no email server. Switch personas or use any 4+ character password.',
        });
        setMode('login');
        return;
      }

      setBusy(true);
      try {
        const result = await sendPasswordReset(parsedEmail.data);
        if (!result.ok) {
          setError(result.error ?? 'Could not send a password reset email.');
          return;
        }
        pushToast({
          type: 'info',
          title: 'Check your inbox',
          description: 'Use the password reset link to choose a new password.',
        });
        setMode('login');
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const parsed = loginSchema.safeParse({ email, password });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? 'Invalid credentials');
          return;
        }
        const res = await loginWithEmail(parsed.data.email, parsed.data.password);
        if (!res.ok) {
          setError(res.error ?? 'Sign in failed');
          return;
        }
        navigate('/');
      } else if (mode === 'reset') {
        const parsedPassword = z.string().min(6, 'Password must be at least 6 characters.').safeParse(password);
        if (!parsedPassword.success) {
          setError(parsedPassword.error.issues[0]?.message ?? 'Enter a valid password.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }
        const result = await updatePassword(parsedPassword.data);
        if (!result.ok) {
          setError(result.error ?? 'Could not update your password.');
          return;
        }
        pushToast({ type: 'success', title: 'Password updated' });
        setMode('login');
        navigate('/', { replace: true });
      } else {
        const parsed = registerSchema.safeParse({
          fullName,
          email,
          password,
          enrollmentNo: enrollmentNo || 'N/A',
          batch: studentBatch,
          requestedRole: selectedRole,
          collegeSlug,
          branchCode,
          semesterNumber,
          divisionName,
          roleProofRef: selectedRole === 'student' ? undefined : roleProofRef,
        });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? 'Invalid registration details');
          return;
        }
        const res = await registerAccount(parsed.data);
        if (!res.ok) {
          setError(res.error ?? 'Registration failed');
          return;
        }
        if (res.requiresEmailConfirmation) {
          setConfirmationEmail(parsed.data.email);
          setMode('login');
          return;
        }
        navigate('/');
      }
    } catch {
      setError('The request could not be completed. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory px-4 py-10 text-navy dark:bg-[#0D1523] dark:text-ivory">
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left Identity Column */}
        <div className="order-2 space-y-6 lg:order-1 lg:col-span-6">
          <div className="flex items-center gap-4">
            <img src="/icons/campus-os-mark.svg" alt="Campus OS" className="h-12 w-12 rounded-2xl shadow-card" />
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight">Campus OS</h1>
              <p className="text-sm text-navy-400 dark:text-campusSlate-300">Your entire college, connected.</p>
            </div>
            <Campus3DEmblem />
          </div>

          <p className="text-sm leading-relaxed text-navy-500 dark:text-campusSlate-200">
            Multi-college campus operating system launching at{' '}
            <strong>NMIET, Talegaon Dabhade, Maharashtra</strong>. Manage Academic Hub, attendance,
            assignments, notes, ShareSpace resource lending, community forums, Senior Connect, and
            Canteen Food Express in one verified workspace.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <SurfaceCard className="p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-campusGreen">
                <Shield className="h-4 w-4" /> Verified Multi-College Isolation
              </div>
              <p className="mt-1 text-xs text-navy-400 dark:text-campusSlate-300">
                Students provide a roll number. Other roles wait for Super Admin approval before their workspace opens.
              </p>
            </SurfaceCard>
            <SurfaceCard className="p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber">
                <UserCheck className="h-4 w-4" /> Role-Enforced Workflows
              </div>
              <p className="mt-1 text-xs text-navy-400 dark:text-campusSlate-300">
                A signup role request never grants access; the Super Admin approves every non-student role.
              </p>
            </SurfaceCard>
          </div>

          {isDemoMode && (
            <SurfaceCard className="border-amber/30 bg-amber/5">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                  <Sparkles className="h-4 w-4" /> Demo Mode Personas (Local Sample Data)
                </span>
                <Badge tone="amber">Not Production</Badge>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {state.users.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      switchDemoPersona(u.id);
                      navigate('/');
                    }}
                    className="rounded-xl border border-navy/10 bg-ivory-50 p-2.5 text-left transition hover:border-amber dark:border-ivory/10 dark:bg-navy-800"
                  >
                    <div className="truncate text-xs font-semibold">{u.fullName}</div>
                    <div className="truncate text-[11px] text-navy-400 dark:text-campusSlate-300">
                      {u.collegeId === 'col_pied' ? 'PIED Tenant' : formatRoleLabel(u.roles[0])}
                    </div>
                  </button>
                ))}
              </div>
            </SurfaceCard>
          )}
        </div>

        {/* Right Auth Card */}
        <SurfaceCard className="order-1 lg:order-2 lg:col-span-6">
          {mode !== 'reset' && (
            <div className="mb-5 flex gap-2 rounded-xl bg-ivory p-1 dark:bg-navy-900">
              {(['login', 'register'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setMode(tab);
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                    mode === tab
                      ? 'bg-navy text-ivory shadow-sm dark:bg-amber dark:text-navy-900'
                      : 'text-navy-400 hover:text-navy dark:text-campusSlate-300'
                  }`}
                >
                  {tab === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              ))}
            </div>
          )}

          {mode === 'register' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="signupCollege" className="mb-1 block text-xs font-semibold">College</label>
                <select
                  id="signupCollege"
                  value={collegeSlug}
                  onChange={(e) => {
                    const nextSlug = e.target.value;
                    const tenantId = nextSlug === 'nmiet' ? 'col_nmiet' : 'col_pied';
                    setCollegeSlug(nextSlug);
                    const nextBranch = state.branches.find((branch) => branch.collegeId === tenantId);
                    const nextSemester = state.semesters.find((semester) => semester.collegeId === tenantId);
                    setBranchCode(nextBranch?.code ?? '');
                    setSemesterNumber(nextSemester?.number ?? 1);
                    setDivisionName('A');
                  }}
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                >
                  {state.colleges.map((college) => (
                    <option key={college.slug} value={college.slug}>{college.shortName} — {college.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="signupBranch" className="mb-1 block text-xs font-semibold">Branch / Department</label>
                <select
                  id="signupBranch"
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                >
                  {state.branches.filter((branch) => branch.collegeId === (collegeSlug === 'nmiet' ? 'col_nmiet' : 'col_pied')).map((branch) => (
                    <option key={branch.code} value={branch.code}>{branch.code} — {branch.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="signupSemester" className="mb-1 block text-xs font-semibold">Semester</label>
                <select
                  id="signupSemester"
                  value={semesterNumber}
                  onChange={(e) => setSemesterNumber(Number(e.target.value))}
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                >
                  {state.semesters.filter((semester) => semester.collegeId === (collegeSlug === 'nmiet' ? 'col_nmiet' : 'col_pied')).map((semester) => (
                    <option key={semester.number} value={semester.number}>{semester.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="signupDivision" className="mb-1 block text-xs font-semibold">Section / Division</label>
                <select
                  id="signupDivision"
                  value={divisionName}
                  onChange={(e) => setDivisionName(e.target.value)}
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                >
                  {state.divisions
                    .filter((division) =>
                      division.collegeId === (collegeSlug === 'nmiet' ? 'col_nmiet' : 'col_pied') &&
                      division.branchId === state.branches.find((branch) => branch.collegeId === (collegeSlug === 'nmiet' ? 'col_nmiet' : 'col_pied') && branch.code === branchCode)?.id &&
                      division.semesterId === state.semesters.find((semester) => semester.collegeId === (collegeSlug === 'nmiet' ? 'col_nmiet' : 'col_pied') && semester.number === semesterNumber)?.id,
                    )
                    .map((division) => (
                      <option key={division.id} value={division.name}>{division.name}</option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {mode === 'register' && selectedRole !== 'student' && (
            <div>
              <label htmlFor="roleProofRef" className="mb-1 block text-xs font-semibold">Proof reference (required for approval)</label>
              <input
                id="roleProofRef"
                type="text"
                value={roleProofRef}
                onChange={(e) => setRoleProofRef(e.target.value)}
                placeholder="Staff ID, appointment letter, CR authorization, etc."
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber dark:border-ivory/15 dark:bg-navy-900"
                required
              />
            </div>
          )}

          {confirmationEmail && mode === 'login' && (
            <div role="status" className="mb-5 rounded-xl border border-campusGreen/30 bg-campusGreen/10 px-3 py-3 text-xs">
              <p className="font-semibold">Confirm your email to finish creating your account.</p>
              <p className="mt-1">
                We sent a link to <strong>{confirmationEmail}</strong>. Check your inbox and spam folder, then return here to sign in.
              </p>
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={busy}
                className="mt-2 font-semibold underline underline-offset-2 disabled:opacity-60"
              >
                Resend confirmation email
              </button>
            </div>
          )}

          {mode === 'login' && (
            <div className="mb-5 space-y-4">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-navy/15 bg-ivory px-4 py-2.5 text-sm font-semibold transition hover:border-amber hover:bg-ivory-50 disabled:opacity-60 dark:border-ivory/15 dark:bg-navy-900"
              >
                <Chrome className="h-4 w-4" aria-hidden="true" />
                Continue with Google
              </button>

              <div className="flex items-center gap-3 text-[11px] text-navy-400 dark:text-campusSlate-300" aria-hidden="true">
                <span className="h-px flex-1 bg-navy/10 dark:bg-ivory/10" />
                or sign in with
                <span className="h-px flex-1 bg-navy/10 dark:bg-ivory/10" />
              </div>

            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="fullName" className="mb-1 block text-xs font-semibold">Full Name</label>
                <input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Tanvi Deshpande"
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber dark:border-ivory/15 dark:bg-navy-900"
                  required
                />
              </div>
            )}

            {mode === 'register' && selectedRole === 'student' && (
              <div>
                <label htmlFor="studentBatch" className="mb-1 block text-xs font-semibold">Student Batch</label>
                <select
                  id="studentBatch"
                  value={studentBatch}
                  onChange={(e) => setStudentBatch(e.target.value as typeof studentBatch)}
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                >
                  <option value="1">Batch 1</option>
                  <option value="2">Batch 2</option>
                  <option value="3">Batch 3</option>
                </select>
              </div>
            )}

            {mode === 'register' && selectedRole === 'student' && (
              <div>
                <label htmlFor="enrollmentNo" className="mb-1 block text-xs font-semibold">Student Roll Number</label>
                <input
                  id="enrollmentNo"
                  type="text"
                  value={enrollmentNo}
                  onChange={(e) => setEnrollmentNo(e.target.value)}
                  placeholder="e.g. NMIET-FE-2026-041"
                  autoComplete="off"
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber dark:border-ivory/15 dark:bg-navy-900"
                  required
                />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label htmlFor="signupRole" className="mb-1 block text-xs font-semibold">Which campus position are you applying for?</label>
                <select
                  id="signupRole"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                >
                  {SIGNUP_ROLES.map((role) => (
                    <option key={role} value={role}>{formatRoleLabel(role)}</option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-navy-400 dark:text-campusSlate-300">
                  Non-student positions are sent to the Super Admin. You will see a waiting page until approval.
                </p>
              </div>
            )}

            {(mode === 'register' || mode === 'forgot' || mode === 'login') && (
              <div>
                <label htmlFor="email" className="mb-1 block text-xs font-semibold">Email Address</label>
                <div className="flex items-center gap-2 rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 focus-within:border-amber dark:border-ivory/15 dark:bg-navy-900">
                  <Mail className="h-4 w-4 text-navy-400" aria-hidden="true" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@nmiet.edu.in"
                    autoComplete="email"
                    className="w-full bg-transparent text-sm outline-none"
                    required
                  />
                </div>
              </div>
            )}

            {mode !== 'forgot' && mode !== 'reset' && (
              <div>
                <label htmlFor="password" className="mb-1 block text-xs font-semibold">Password</label>
                <div className="flex items-center gap-2 rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 focus-within:border-amber dark:border-ivory/15 dark:bg-navy-900">
                  <KeyRound className="h-4 w-4 text-navy-400" aria-hidden="true" />
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    className="w-full bg-transparent text-sm outline-none"
                    required
                  />
                </div>
              </div>
            )}

            {mode === 'reset' && (
              <>
                <div>
                  <label htmlFor="password" className="mb-1 block text-xs font-semibold">New Password</label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber dark:border-ivory/15 dark:bg-navy-900"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="confirmPassword" className="mb-1 block text-xs font-semibold">Confirm New Password</label>
                  <input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber dark:border-ivory/15 dark:bg-navy-900"
                    required
                  />
                </div>
              </>
            )}

            {error && (
              <div role="alert" aria-live="polite" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-ivory shadow-card transition hover:bg-navy-600 disabled:opacity-60 dark:bg-amber dark:text-navy-900"
            >
              <span>
                {mode === 'login'
                  ? 'Sign In to Campus OS'
                  : mode === 'register'
                    ? 'Create Account'
                    : mode === 'forgot'
                      ? 'Send Reset Link'
                      : 'Update Password'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {mode !== 'reset' && (
              <div className="flex items-center justify-between text-xs text-navy-400 dark:text-campusSlate-300">
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'forgot' ? 'login' : 'forgot');
                    setError(null);
                  }}
                  className="hover:underline"
                >
                  {mode === 'forgot' ? 'Back to Sign In' : 'Forgot password?'}
                </button>
                {mode === 'register' && <span>Students can join without proof</span>}
              </div>
            )}
          </form>
        </SurfaceCard>
      </div>
    </div>
  );
};
