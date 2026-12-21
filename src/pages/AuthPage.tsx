import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ArrowRight, Chrome, KeyRound, Mail, Shield, Smartphone, Sparkles, UserCheck } from 'lucide-react';
import { useCampus } from '@/app/CampusContext';
import { Badge, Campus3DEmblem, SurfaceCard } from '@/components/ui/MotionPrimitives';
import { formatRoleLabel } from '@/lib/utils';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
});

const registerSchema = z.object({
  fullName: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const phoneSchema = z.string().regex(/^\+[1-9]\d{7,14}$/, 'Use international format, such as +14155550123');
const phoneCodeSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code from your text message');

export const AuthPage: React.FC = () => {
  const {
    isDemoMode,
    isAuthReady,
    isPasswordRecovery,
    currentUser,
    state,
    loginWithEmail,
    loginWithGoogle,
    sendPhoneLoginCode,
    verifyPhoneLoginCode,
    sendPasswordReset,
    updatePassword,
    registerAccount,
    switchDemoPersona,
    pushToast,
  } = useCampus();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('email');
  const [phone, setPhone] = useState('');
  const [phoneCode, setPhoneCode] = useState('');
  const [phoneCodeSent, setPhoneCodeSent] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('aarav.kulkarni@nmiet.edu.in');
  const [password, setPassword] = useState('demo1234');
  const [confirmPassword, setConfirmPassword] = useState('');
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
      if (mode === 'login' && loginMethod === 'phone') {
        const normalizedPhone = phone.replace(/[^\d+]/g, '');
        const parsedPhone = phoneSchema.safeParse(normalizedPhone);
        if (!parsedPhone.success) {
          setError(parsedPhone.error.issues[0]?.message ?? 'Enter a valid mobile number.');
          return;
        }

        if (!phoneCodeSent) {
          const result = await sendPhoneLoginCode(parsedPhone.data);
          if (!result.ok) {
            setError(result.error ?? 'Could not send a code.');
            return;
          }
          setPhoneCodeSent(true);
          pushToast({
            type: 'info',
            title: 'Verification code sent',
            description: 'Enter the 6-digit code sent to your mobile number.',
          });
          return;
        }

        const parsedCode = phoneCodeSchema.safeParse(phoneCode.trim());
        if (!parsedCode.success) {
          setError(parsedCode.error.issues[0]?.message ?? 'Enter the 6-digit code.');
          return;
        }
        const result = await verifyPhoneLoginCode(parsedPhone.data, parsedCode.data);
        if (!result.ok) {
          setError(result.error ?? 'Phone sign-in failed.');
          return;
        }
        navigate('/', { replace: true });
      } else if (mode === 'login') {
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
        const parsed = registerSchema.safeParse({ fullName, email, password });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? 'Invalid registration details');
          return;
        }
        const res = await registerAccount(parsed.data);
        if (!res.ok) {
          setError(res.error ?? 'Registration failed');
          return;
        }
        navigate('/profile');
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
                Open account registration is separated from college affiliation, verification, and role approval.
              </p>
            </SurfaceCard>
            <SurfaceCard className="p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber">
                <UserCheck className="h-4 w-4" /> Role-Enforced Workflows
              </div>
              <p className="mt-1 text-xs text-navy-400 dark:text-campusSlate-300">
                Students cannot self-assign privileged roles like Faculty, Canteen Owner, or Moderator.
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
                    setLoginMethod('email');
                    setPhoneCodeSent(false);
                    setPhoneCode('');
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

              <div className="flex gap-2" role="group" aria-label="Choose sign-in method">
                {(['email', 'phone'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      setLoginMethod(method);
                      setError(null);
                    }}
                    aria-pressed={loginMethod === method}
                    className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                      loginMethod === method
                        ? 'border-navy bg-navy text-ivory dark:border-amber dark:bg-amber dark:text-navy-900'
                        : 'border-navy/10 text-navy-400 hover:text-navy dark:border-ivory/10 dark:text-campusSlate-300'
                    }`}
                  >
                    {method === 'email' ? 'Email' : 'Mobile number'}
                  </button>
                ))}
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

            {(mode === 'register' || mode === 'forgot' || (mode === 'login' && loginMethod === 'email')) && (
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

            {mode === 'login' && loginMethod === 'phone' && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="mobileNumber" className="mb-1 block text-xs font-semibold">Mobile Number</label>
                  <div className="flex items-center gap-2 rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 focus-within:border-amber dark:border-ivory/15 dark:bg-navy-900">
                    <Smartphone className="h-4 w-4 text-navy-400" aria-hidden="true" />
                    <input
                      id="mobileNumber"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      autoComplete="tel"
                      className="w-full bg-transparent text-sm outline-none"
                      required
                    />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-navy-400 dark:text-campusSlate-300">
                    Include your country code. Use a number already linked to your account.
                  </p>
                </div>
                {phoneCodeSent && (
                  <div>
                    <label htmlFor="phoneCode" className="mb-1 block text-xs font-semibold">SMS Verification Code</label>
                    <input
                      id="phoneCode"
                      type="text"
                      value={phoneCode}
                      onChange={(e) => setPhoneCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      className="w-full rounded-xl border border-navy/15 bg-ivory px-3.5 py-2.5 text-sm tracking-[0.3em] outline-none focus:border-amber dark:border-ivory/15 dark:bg-navy-900"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPhoneCodeSent(false);
                        setPhoneCode('');
                        setError(null);
                      }}
                      className="mt-2 text-xs font-semibold text-navy-500 underline underline-offset-2 dark:text-campusSlate-300"
                    >
                      Use a different number or request a new code
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode !== 'forgot' && mode !== 'reset' && !(mode === 'login' && loginMethod === 'phone') && (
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
                  ? loginMethod === 'phone'
                    ? phoneCodeSent
                      ? 'Verify SMS Code'
                      : 'Send SMS Code'
                    : 'Sign In to Campus OS'
                  : mode === 'register'
                    ? 'Register Account (Unverified)'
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
                    setLoginMethod('email');
                    setPhoneCodeSent(false);
                    setPhoneCode('');
                    setError(null);
                  }}
                  className="hover:underline"
                >
                  {mode === 'forgot' ? 'Back to Sign In' : 'Forgot password?'}
                </button>
                {mode === 'register' && <span>College verification follows registration</span>}
              </div>
            )}
          </form>
        </SurfaceCard>
      </div>
    </div>
  );
};
