import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ArrowRight, Chrome, KeyRound, Mail, Shield, Sparkles, UserCheck } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { supabase } from '@/lib/supabase';
import { Badge, Campus3DEmblem, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatRoleLabel } from '@/lib/utils';
import { getBatchFromRollNumber } from '@/lib/batchUtils';
import type { UserRole } from '@/types/campus';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
});

const registerSchema = z.object({
  fullName: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  enrollmentNo: z.string().trim().max(32, 'Roll number is too long.').optional(),
  academicYear: z.number().int().min(1).max(4).optional(),
  batch: z.enum(['1', '2', '3']).optional(),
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
  branchCode: z.string().optional(),
  semesterNumber: z.number().int().min(1).optional(),
  divisionName: z.string().optional(),
  roleProofRef: z.string().optional(),
}).superRefine((value, context) => {
  if (value.requestedRole === 'student') {
    if (!value.enrollmentNo?.trim() || value.enrollmentNo.trim().length < 2) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['enrollmentNo'], message: 'Enter your student roll number.' });
    }
    if (!value.academicYear || !value.batch || !value.branchCode || !value.semesterNumber || !value.divisionName) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'Complete your student academic details.' });
    }
  } else if (!value.roleProofRef?.trim()) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['roleProofRef'],
      message: 'Complete the requested role details.',
    });
  }
});

type RoleField = {
  name: string;
  label: string;
  placeholder: string;
};

const ROLE_FIELDS: Partial<Record<UserRole, RoleField[]>> = {
  senior: [
    { name: 'department', label: 'Graduated Department', placeholder: 'e.g. Computer Engineering' },
    { name: 'graduationYear', label: 'Graduation Year', placeholder: 'e.g. 2023' },
    { name: 'alumniReference', label: 'Alumni ID or verification reference', placeholder: 'Alumni ID or other verification reference' },
  ],
  faculty: [
    { name: 'department', label: 'Department', placeholder: 'e.g. Computer Engineering' },
    { name: 'staffId', label: 'Faculty / Staff ID', placeholder: 'Your institution-issued ID' },
    { name: 'appointmentReference', label: 'Appointment proof reference', placeholder: 'Appointment letter or HR reference' },
  ],
  class_representative: [
    { name: 'department', label: 'Department', placeholder: 'e.g. Computer Engineering' },
    { name: 'representedSection', label: 'Section represented', placeholder: 'e.g. COMP-A' },
    { name: 'studentRollNo', label: 'Student roll number', placeholder: 'Your student roll number' },
    { name: 'authorizationReference', label: 'CR authorization reference', placeholder: 'Faculty approval or appointment reference' },
  ],
  club_coordinator: [
    { name: 'clubName', label: 'Club / organization name', placeholder: 'Name of the club you coordinate' },
    { name: 'coordinatorTitle', label: 'Your coordinator position', placeholder: 'e.g. President, Technical Lead' },
    { name: 'sponsorReference', label: 'Faculty sponsor or authorization', placeholder: 'Faculty sponsor name or approval reference' },
  ],
  canteen_owner: [
    { name: 'businessName', label: 'Business / canteen name', placeholder: 'Name shown on your canteen license' },
    { name: 'businessLicense', label: 'Business license / registration', placeholder: 'License or registration reference' },
    { name: 'serviceLocation', label: 'Service location on campus', placeholder: 'Building, floor, or canteen location' },
  ],
  canteen_employee: [
    { name: 'businessName', label: 'Canteen / employer name', placeholder: 'Name of your canteen or employer' },
    { name: 'employeeId', label: 'Employee ID', placeholder: 'Your employee or contractor ID' },
    { name: 'supervisorReference', label: 'Supervisor / employment reference', placeholder: 'Supervisor name or employment reference' },
  ],
  delivery_employee: [
    { name: 'employerName', label: 'Employer / delivery provider', placeholder: 'Name of your employer or provider' },
    { name: 'employeeId', label: 'Employee ID', placeholder: 'Your employee or contractor ID' },
    { name: 'serviceArea', label: 'Assigned delivery area', placeholder: 'Campus buildings or delivery zone' },
  ],
  principal: [
    { name: 'administrativeTitle', label: 'Administrative title', placeholder: 'e.g. Principal, Director' },
    { name: 'officeName', label: 'Administrative office / institution', placeholder: 'Office or institution name' },
    { name: 'appointmentReference', label: 'Official appointment reference', placeholder: 'Appointment letter or official reference' },
  ],
  moderator: [
    { name: 'responsibilityArea', label: 'Moderation responsibility', placeholder: 'e.g. Student community, campus-wide' },
    { name: 'staffId', label: 'Staff / authorization ID', placeholder: 'Your staff ID or authorization' },
    { name: 'authorizationReference', label: 'Approval reference', placeholder: 'Admin authorization reference' },
  ],
};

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
  const [registrationStep, setRegistrationStep] = useState<'role' | 'details'>('role');
  const [fullName, setFullName] = useState('');
  const [enrollmentNo, setEnrollmentNo] = useState('');
  const [academicYear, setAcademicYear] = useState(1);
  const [studentBatch, setStudentBatch] = useState<'1' | '2' | '3'>('1');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [collegeSlug, setCollegeSlug] = useState('nmiet');
  const [loginColleges, setLoginColleges] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [loginCollegeId, setLoginCollegeId] = useState('');
  const [collegesLoading, setCollegesLoading] = useState(true);
  const [branchCode, setBranchCode] = useState('FE');
  const [semesterNumber, setSemesterNumber] = useState(1);
  const [divisionName, setDivisionName] = useState('A');
  const [roleDetails, setRoleDetails] = useState<Record<string, string>>({});
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const loadColleges = async () => {
      if (!supabase) {
        const demo = state.colleges.filter((college) => college.isActive).map((college) => ({ id: college.id, name: college.name, slug: college.slug }));
        if (active) { setLoginColleges(demo); setLoginCollegeId((current) => current || demo[0]?.id || ''); setCollegesLoading(false); }
        return;
      }
      const { data, error: collegeError } = await supabase
        .from('colleges')
        .select('id,name,slug')
        .eq('is_active', true)
        .order('name');
      if (!active) return;
      if (collegeError) {
        setError('Could not load affiliated colleges. Please refresh and try again.');
        setLoginColleges([]);
      } else {
        const colleges = data ?? [];
        setLoginColleges(colleges);
        const requestedCollegeId = new URLSearchParams(window.location.search).get('collegeId');
        setLoginCollegeId((current) => current || (requestedCollegeId && colleges.some((college) => college.id === requestedCollegeId) ? requestedCollegeId : colleges[0]?.id || ''));
      }
      setCollegesLoading(false);
    };
    void loadColleges();
    return () => { active = false; };
  }, [isDemoMode, state.colleges]);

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
      if (!loginCollegeId && isDemoMode) {
        setError('Select your college first to sign in to Demo Mode.');
        return;
      }
      const result = await loginWithGoogle(loginCollegeId);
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
        if (!loginCollegeId && isDemoMode) {
          setError('Select your college first to sign in to Demo Mode.');
          return;
        }
        const res = await loginWithEmail(parsed.data.email, parsed.data.password, loginCollegeId);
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
        const roleSpecificFields = ROLE_FIELDS[selectedRole] ?? [];
        const submittedRoleDetails = roleSpecificFields.map((field) => (
          `${field.label}: ${roleDetails[field.name]?.trim() ?? ''}`
        ));
        const roleDetailsComplete = roleSpecificFields.every((field) => roleDetails[field.name]?.trim());
        if (!roleDetailsComplete) {
          setError('Complete the fields shown for your selected role.');
          return;
        }
        const parsed = registerSchema.safeParse({
          fullName,
          email,
          password,
          enrollmentNo: selectedRole === 'student' ? enrollmentNo : undefined,
          academicYear: selectedRole === 'student' ? academicYear : undefined,
          batch: selectedRole === 'student' ? studentBatch : undefined,
          requestedRole: selectedRole,
          collegeSlug,
          branchCode: selectedRole === 'student' ? branchCode : undefined,
          semesterNumber: selectedRole === 'student' ? semesterNumber : undefined,
          divisionName: selectedRole === 'student' ? divisionName : undefined,
          roleProofRef: selectedRole === 'student' ? undefined : submittedRoleDetails.join(' | '),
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

  const signupCollegeId = collegeSlug === 'nmiet' ? 'col_nmiet' : 'col_pied';
  const branchHasStudentSection = (collegeId: string, branchId: string) =>
    state.divisions.some((division) =>
      division.collegeId === collegeId && division.branchId === branchId,
    );
  const studentBranches = state.branches.filter((branch) =>
    branch.collegeId === signupCollegeId &&
    branchHasStudentSection(signupCollegeId, branch.id),
  );
  const selectedStudentBranch = studentBranches.find((branch) => branch.code === branchCode);
  const studentSemesters = state.semesters.filter((semester) =>
    semester.collegeId === signupCollegeId &&
    state.divisions.some((division) =>
      division.collegeId === signupCollegeId &&
      division.branchId === selectedStudentBranch?.id &&
      division.semesterId === semester.id,
    ),
  );
  const studentYears = [...new Set(studentSemesters.map((semester) => Math.ceil(semester.number / 2)))];
  const yearSemesters = studentSemesters.filter((semester) =>
    Math.ceil(semester.number / 2) === academicYear,
  );
  const studentBranchSections = state.divisions.filter((division) =>
    division.collegeId === signupCollegeId &&
    division.branchId === selectedStudentBranch?.id,
  );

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
                    if (tab === 'register') setRegistrationStep('role');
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

          {mode === 'register' && registrationStep === 'role' && (
            <section aria-labelledby="signup-role-heading" className="space-y-4">
              <div>
                <h2 id="signup-role-heading" className="font-display text-xl font-bold">Who are you joining as?</h2>
                <p className="mt-1 text-xs text-navy-400 dark:text-campusSlate-300">
                  Choose your role first. We’ll only ask for details that apply to it.
                </p>
              </div>
              <label htmlFor="signupRole" className="sr-only">Choose your campus role</label>
              <select
                id="signupRole"
                value={selectedRole}
                onChange={(e) => {
                  setSelectedRole(e.target.value as UserRole);
                  setRoleDetails({});
                  setError(null);
                }}
                className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-3 text-sm dark:border-ivory/15 dark:bg-navy-900"
              >
                {SIGNUP_ROLES.map((role) => (
                  <option key={role} value={role}>{formatRoleLabel(role)}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setRegistrationStep('details');
                  setError(null);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-ivory dark:bg-amber dark:text-navy-900"
              >
                Continue as {formatRoleLabel(selectedRole)} <ArrowRight className="h-4 w-4" />
              </button>
            </section>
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
              <div>
                <label htmlFor="loginCollege" className="mb-1 block text-xs font-semibold">
                  Choose your college{!isDemoMode && <span className="font-normal text-navy-400"> (optional for Super Admins)</span>}
                </label>
                <select
                  id="loginCollege"
                  value={loginCollegeId}
                  onChange={(event) => setLoginCollegeId(event.target.value)}
                  disabled={busy || collegesLoading}
                  required={isDemoMode}
                  className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber disabled:opacity-60 dark:border-ivory/15 dark:bg-navy-900"
                >
                  <option value="">{collegesLoading ? 'Loading affiliated colleges…' : 'Select your college or leave blank for Super Admin'}</option>
                  {loginColleges.map((college) => <option key={college.id} value={college.id}>{college.name}</option>)}
                </select>
                <p className="mt-1 text-[11px] text-navy-400 dark:text-campusSlate-300">
                  {isDemoMode
                    ? 'Demo sign-in requires a college. Use a demo persona to explore each role.'
                    : 'Campus accounts must choose their college. Leave this blank only for an account already granted the platform Super Admin role.'}
                </p>
                {!collegesLoading && loginColleges.length === 0 && (
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                    {isDemoMode
                      ? 'No active affiliated colleges are available.'
                      : 'No active colleges are configured. Only a pre-authorized Super Admin can sign in.'}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy || (isDemoMode && !loginCollegeId) || collegesLoading}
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

          {mode === 'register' && registrationStep === 'details' && (
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-navy-400 dark:text-campusSlate-300">Creating account as</div>
                <div className="font-semibold">{formatRoleLabel(selectedRole)}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRegistrationStep('role');
                  setError(null);
                }}
                className="text-xs font-semibold text-campusGreen underline underline-offset-2"
              >
                Change role
              </button>
            </div>
          )}

          {mode !== 'register' || registrationStep === 'details' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor="signupCollege" className="mb-1 block text-xs font-semibold">College / Institution</label>
                    <select
                      id="signupCollege"
                      value={collegeSlug}
                      onChange={(e) => {
                        const nextSlug = e.target.value;
                        const tenantId = nextSlug === 'nmiet' ? 'col_nmiet' : 'col_pied';
                        const nextBranch = state.branches.find((branch) =>
                          branch.collegeId === tenantId &&
                          state.divisions.some((division) =>
                            division.collegeId === tenantId && division.branchId === branch.id,
                          ),
                        );
                        const nextSemester = state.semesters.find((semester) =>
                          semester.collegeId === tenantId &&
                          state.divisions.some((division) =>
                            division.collegeId === tenantId &&
                            division.branchId === nextBranch?.id &&
                            division.semesterId === semester.id,
                          ),
                        );
                        const nextSection = state.divisions.find((division) =>
                          division.collegeId === tenantId &&
                          division.branchId === nextBranch?.id &&
                          division.semesterId === nextSemester?.id,
                        );
                        setCollegeSlug(nextSlug);
                        setBranchCode(nextBranch?.code ?? '');
                        setSemesterNumber(nextSemester?.number ?? 1);
                        setAcademicYear(nextSemester ? Math.ceil(nextSemester.number / 2) : 1);
                        setDivisionName(nextSection?.name ?? '');
                      }}
                      className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                      required
                    >
                      {state.colleges.map((college) => (
                        <option key={college.slug} value={college.slug}>{college.shortName} — {college.name}</option>
                      ))}
                    </select>
                  </div>

                  {selectedRole === 'student' && (
                    <section className="grid gap-3 sm:grid-cols-2" aria-label="Student academic details">
                      <div>
                        <label htmlFor="academicYear" className="mb-1 block text-xs font-semibold">Academic Year</label>
                        <select
                          id="academicYear"
                          value={academicYear}
                          onChange={(e) => {
                            const nextYear = Number(e.target.value);
                            const nextSemester = studentSemesters.find((semester) =>
                              Math.ceil(semester.number / 2) === nextYear,
                            );
                            setAcademicYear(nextYear);
                            if (nextSemester) {
                              setSemesterNumber(nextSemester.number);
                              setDivisionName(studentBranchSections.find(
                                (section) => section.semesterId === nextSemester.id,
                              )?.name ?? '');
                            }
                          }}
                          className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                        >
                          {studentYears.map((year) => <option key={year} value={year}>Year {year}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="signupBranch" className="mb-1 block text-xs font-semibold">Branch</label>
                        <select
                          id="signupBranch"
                          value={branchCode}
                          onChange={(e) => {
                            const nextBranch = studentBranches.find((branch) => branch.code === e.target.value);
                            const nextSemester = state.semesters.find((semester) =>
                              semester.collegeId === signupCollegeId &&
                              state.divisions.some((division) =>
                                division.collegeId === signupCollegeId &&
                                division.branchId === nextBranch?.id &&
                                division.semesterId === semester.id,
                              ),
                            );
                            const nextSection = state.divisions.find((division) =>
                              division.collegeId === signupCollegeId &&
                              division.branchId === nextBranch?.id &&
                              division.semesterId === nextSemester?.id,
                            );
                            setBranchCode(e.target.value);
                            if (nextSemester) {
                              setSemesterNumber(nextSemester.number);
                              setAcademicYear(Math.ceil(nextSemester.number / 2));
                            }
                            setDivisionName(nextSection?.name ?? '');
                          }}
                          className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                        >
                          {studentBranches.map((branch) => (
                            <option key={branch.code} value={branch.code}>{branch.code} — {branch.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="signupSemester" className="mb-1 block text-xs font-semibold">Semester</label>
                        <select
                          id="signupSemester"
                          value={semesterNumber}
                          onChange={(e) => {
                            const nextNumber = Number(e.target.value);
                            const nextSemester = studentSemesters.find((semester) => semester.number === nextNumber);
                            setSemesterNumber(nextNumber);
                            setAcademicYear(Math.ceil(nextNumber / 2));
                            setDivisionName(studentBranchSections.find(
                              (section) => section.semesterId === nextSemester?.id,
                            )?.name ?? '');
                          }}
                          className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm dark:border-ivory/15 dark:bg-navy-900"
                        >
                          {yearSemesters.map((semester) => (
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
                          {studentBranchSections
                            .filter((division) =>
                              division.semesterId === studentSemesters.find((semester) => semester.number === semesterNumber)?.id,
                            )
                            .map((division) => <option key={division.id} value={division.name}>{division.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="studentBatch" className="mb-1 block text-xs font-semibold">Batch (auto from roll no.)</label>
                        <input
                          id="studentBatch"
                          type="text"
                          readOnly
                          value={
                            getBatchFromRollNumber(enrollmentNo)
                              ? `Batch ${getBatchFromRollNumber(enrollmentNo)}`
                              : 'Auto-set from roll no.'
                          }
                          className="w-full cursor-default rounded-xl border border-navy/10 bg-navy/5 px-3.5 py-2.5 text-sm font-medium text-navy-600 outline-none dark:border-ivory/10 dark:bg-navy-800/60 dark:text-campusSlate-200"
                        />
                      </div>
                      <div>
                        <label htmlFor="enrollmentNo" className="mb-1 block text-xs font-semibold">Student Roll Number</label>
                        <input
                          id="enrollmentNo"
                          type="text"
                          value={enrollmentNo}
                          onChange={(e) => {
                            const nextValue = e.target.value;
                            setEnrollmentNo(nextValue);
                            const derivedBatch = getBatchFromRollNumber(nextValue);
                            if (derivedBatch !== null) {
                              setStudentBatch(String(derivedBatch) as '1' | '2' | '3');
                            }
                          }}
                          placeholder="e.g. FY26CEA01 or 41"
                          autoComplete="off"
                          className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber dark:border-ivory/15 dark:bg-navy-900"
                          required
                        />
                      </div>
                    </section>
                  )}

                  {ROLE_FIELDS[selectedRole]?.map((field) => (
                    <div key={field.name}>
                      <label htmlFor={`roleField-${field.name}`} className="mb-1 block text-xs font-semibold">{field.label}</label>
                      <input
                        id={`roleField-${field.name}`}
                        type="text"
                        value={roleDetails[field.name] ?? ''}
                        onChange={(e) => setRoleDetails((previous) => ({ ...previous, [field.name]: e.target.value }))}
                        placeholder={field.placeholder}
                        autoComplete="off"
                        className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber dark:border-ivory/15 dark:bg-navy-900"
                        required
                      />
                    </div>
                  ))}

                  <div className="border-t border-navy/10 pt-4 dark:border-ivory/10">
                    <h3 className="mb-3 text-sm font-semibold">Account details</h3>
                    <label htmlFor="fullName" className="mb-1 block text-xs font-semibold">Full Name</label>
                    <input
                      id="fullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      autoComplete="name"
                      className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm outline-none focus:border-amber dark:border-ivory/15 dark:bg-navy-900"
                      required
                    />
                  </div>
                </>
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
                  {mode === 'register' && <span>Staff workspaces open after Super Admin approval</span>}
                </div>
              )}
            </form>
          ) : null}
        </SurfaceCard>
      </div>
    </div>
  );
};
