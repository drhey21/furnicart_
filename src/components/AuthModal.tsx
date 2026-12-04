import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react';
import {
  validateLoginInput,
  validateLoginOtpCode,
  validateSignUpInput,
  type AuthUser,
  type UserNotification,
  type UserRole,
} from '../shared/catalog.ts';

export type AuthMode = 'login' | 'signup';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthMode;
  initialRole?: UserRole;
  onClose: () => void;
  onAuthSuccess: (payload: {
    token: string;
    user: AuthUser;
    notifications: UserNotification[];
    mode: AuthMode;
  }) => void;
}

export function AuthModal({
  open,
  initialMode,
  initialRole = 'customer',
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [shopName, setShopName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loginChallengeToken, setLoginChallengeToken] = useState<string | null>(null);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [resendingOtp, setResendingOtp] = useState(false);
  const [resendNotice, setResendNotice] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetLoginChallenge = () => {
    setLoginChallengeToken(null);
    setMaskedEmail('');
    setPreviewCode(null);
    setOtpCode('');
    setResendingOtp(false);
    setResendNotice('');
  };

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setRole(initialRole);
      setErrors({});
      setSubmitError('');
      setSubmitting(false);
      resetLoginChallenge();
    }
  }, [open, initialMode, initialRole]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const isOtpStep = mode === 'login' && Boolean(loginChallengeToken);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrors({});
    setSubmitError('');
    resetLoginChallenge();
  };

  const handleBackToCredentials = () => {
    resetLoginChallenge();
    setErrors({});
    setSubmitError('');
  };

  const handleResendLoginOtp = async () => {
    if (!loginChallengeToken) return;
    setSubmitError('');
    setResendNotice('');
    setResendingOtp(true);
    try {
      const res = await fetch('/api/auth/login/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken: loginChallengeToken }),
      });

      const data = (await res.json()) as {
        sent?: boolean;
        challengeToken?: string;
        maskedEmail?: string;
        previewCode?: string;
        error?: string;
      };

      if (!res.ok || !data.sent || !data.challengeToken) {
        setSubmitError(data.error ?? 'Could not resend verification code. Please try logging in again.');
        return;
      }

      setLoginChallengeToken(data.challengeToken);
      setMaskedEmail(data.maskedEmail ?? maskedEmail);
      setPreviewCode(data.previewCode ?? null);
      setOtpCode('');
      setErrors({});
      setResendNotice('A new 6-digit verification code was sent to your email.');
    } catch {
      setSubmitError('Unable to resend verification code. Please try again.');
    } finally {
      setResendingOtp(false);
    }
  };

  const handleVerifyLoginOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!loginChallengeToken) return;
    setSubmitError('');
    setResendNotice('');

    const validation = validateLoginOtpCode(otpCode);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: loginChallengeToken,
          code: otpCode.trim(),
        }),
      });

      const data = (await res.json()) as {
        token?: string;
        user?: AuthUser;
        notifications?: UserNotification[];
        error?: string;
        errors?: Record<string, string>;
      };

      if (!res.ok || !data.token || !data.user) {
        if (data.errors) setErrors(data.errors);
        setSubmitError(data.error ?? 'Could not verify your code. Please check and try again.');
        return;
      }

      setPassword('');
      resetLoginChallenge();
      onAuthSuccess({
        token: data.token,
        user: data.user,
        notifications: data.notifications ?? [],
        mode: 'login',
      });
      onClose();
    } catch {
      setSubmitError('Unable to reach the verification service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    if (isOtpStep) {
      await handleVerifyLoginOtp(e);
      return;
    }

    e.preventDefault();
    setSubmitError('');

    const validation =
      mode === 'signup'
        ? validateSignUpInput({ fullName, email, password, phone, role, shopName })
        : validateLoginInput({ email, password });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const body =
        mode === 'signup'
          ? {
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              phone: phone.trim(),
              role,
              shopName: role === 'seller' ? shopName.trim() : undefined,
            }
          : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = (await res.json()) as {
        requiresOtp?: boolean;
        challengeToken?: string;
        maskedEmail?: string;
        previewCode?: string;
        token?: string;
        user?: AuthUser;
        notifications?: UserNotification[];
        error?: string;
        errors?: Record<string, string>;
      };

      if (mode === 'login' && res.ok && data.requiresOtp && data.challengeToken) {
        setLoginChallengeToken(data.challengeToken);
        setMaskedEmail(data.maskedEmail ?? email.trim());
        setPreviewCode(data.previewCode ?? null);
        setOtpCode('');
        setResendNotice('');
        setErrors({});
        setSubmitError('');
        return;
      }

      if (!res.ok || !data.token || !data.user) {
        if (data.errors) setErrors(data.errors);
        setSubmitError(data.error ?? 'Authentication failed. Please check your details.');
        return;
      }

      setPassword('');
      resetLoginChallenge();
      onAuthSuccess({
        token: data.token,
        user: data.user,
        notifications: data.notifications ?? [],
        mode,
      });
      onClose();
    } catch {
      setSubmitError('Unable to reach the authentication service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#141413]/72 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        isOtpStep
          ? 'Verify login email code'
          : mode === 'signup'
            ? 'Create FurniCart account'
            : 'Log in to FurniCart'
      }
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#141413]/15 bg-[#FAF8F3] shadow-2xl sm:max-h-[92vh] sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#141413]/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-[#C8521A] uppercase">
              {isOtpStep ? 'Email Verification' : 'FurniCart Account'}
            </p>
            <h2 className="mt-0.5 font-display text-lg font-semibold text-[#141413] sm:text-xl">
              {isOtpStep
                ? 'Enter Verification Code'
                : mode === 'signup'
                  ? 'Create Your Account'
                  : 'Welcome Back'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close authentication modal"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#141413] hover:bg-[#EDE6D8] disabled:opacity-50 sm:h-9 sm:w-9 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher Tabs (hidden during step 2 OTP verification) */}
        {!isOtpStep && (
          <div className="px-4 pt-4 sm:px-6 sm:pt-5">
            <div
              role="tablist"
              aria-label="Account action"
              className="grid grid-cols-2 gap-1.5 rounded-full bg-[#EFE8DC] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`rounded-full py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#141413] text-[#FAF8F3]'
                    : 'text-[#3F3B35] hover:text-[#141413]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`rounded-full py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#141413] text-[#FAF8F3]'
                    : 'text-[#3F3B35] hover:text-[#141413]'
                }`}
              >
                Sign Up
              </button>
            </div>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-[#C8521A] bg-[#F6E6DC] px-4 py-2.5 text-xs font-medium text-[#141413]"
            >
              {submitError}
            </div>
          )}

          {isOtpStep ? (
            <>
              <div className="space-y-3 rounded-xl border border-[#C8521A]/35 bg-[#F6E6DC]/65 p-4">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#C8521A]"
                    aria-hidden="true"
                  />
                  <div className="text-xs leading-relaxed text-[#242321]">
                    <p className="font-semibold text-[#141413]">
                      One-time verification code sent to {maskedEmail}
                    </p>
                    <p className="mt-0.5 text-[#524E47]">
                      Enter the 6-digit verification code sent to your email within 5 minutes to
                      complete log in.
                    </p>
                  </div>
                </div>

                {previewCode && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[#141413]/12 bg-white px-3.5 py-2.5">
                    <div>
                      <p className="text-[10px] font-semibold tracking-wider text-[#6B655C] uppercase">
                        Email Preview · Verification Code
                      </p>
                      <p
                        data-testid="login-preview-code"
                        className="mt-0.5 font-mono text-lg font-bold tracking-[0.22em] text-[#141413] tabular-nums"
                      >
                        {previewCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpCode(previewCode);
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.code;
                          return next;
                        });
                        setSubmitError('');
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#141413]/20 bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#141413] hover:border-[#C8521A] hover:text-[#C8521A] whitespace-nowrap cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Use Code</span>
                    </button>
                  </div>
                )}
              </div>

              {resendNotice && (
                <p className="rounded-xl border border-[#141413]/15 bg-[#EFE8DC] px-3.5 py-2 text-xs font-medium text-[#141413]">
                  {resendNotice}
                </p>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-login-otp" className="block text-xs font-medium text-[#242321]">
                    6-Digit Verification Code
                  </label>
                  <button
                    type="button"
                    disabled={resendingOtp || submitting}
                    onClick={() => void handleResendLoginOtp()}
                    className="text-xs font-semibold text-[#C8521A] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {resendingOtp ? 'Sending...' : 'Resend Code'}
                  </button>
                </div>
                <div className="relative mt-1">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655C]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-login-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit code"
                    className="w-full rounded-xl border border-[#141413]/20 bg-white py-2.5 pl-9 pr-3 font-mono text-sm tracking-[0.2em] text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                </div>
                {errors.code && <p className="mt-1 text-xs text-[#C8521A]">{errors.code}</p>}
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleBackToCredentials}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#141413]/20 bg-white px-4 py-3 text-xs font-semibold text-[#141413] hover:border-[#141413] disabled:opacity-50 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-full bg-[#141413] px-5 py-3 text-sm font-semibold text-[#FAF8F3] transition-colors hover:bg-[#C8521A] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Verifying Code...' : 'Verify & Log In'}
                </button>
              </div>
            </>
          ) : (
            <>
              {mode === 'signup' && (
                <div>
                  <span className="block text-xs font-medium text-[#242321]">
                    Choose Account Type
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Account role"
                    className="mt-1.5 grid grid-cols-2 gap-2.5"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={role === 'customer'}
                      onClick={() => {
                        setRole('customer');
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.shopName;
                          return next;
                        });
                      }}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        role === 'customer'
                          ? 'border-[#C8521A] bg-[#F6E6DC] ring-1 ring-[#C8521A]'
                          : 'border-[#141413]/15 bg-white hover:border-[#141413]/35'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                        <ShoppingBag
                          className={`h-3.5 w-3.5 ${role === 'customer' ? 'text-[#C8521A]' : 'text-[#6B655C]'}`}
                          aria-hidden="true"
                        />
                        <span>Customer</span>
                      </span>
                      <span className="text-[11px] leading-snug text-[#524E47]">
                        Buy furniture & track orders
                      </span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={role === 'seller'}
                      onClick={() => setRole('seller')}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        role === 'seller'
                          ? 'border-[#C8521A] bg-[#F6E6DC] ring-1 ring-[#C8521A]'
                          : 'border-[#141413]/15 bg-white hover:border-[#141413]/35'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                        <Store
                          className={`h-3.5 w-3.5 ${role === 'seller' ? 'text-[#C8521A]' : 'text-[#6B655C]'}`}
                          aria-hidden="true"
                        />
                        <span>Seller</span>
                      </span>
                      <span className="text-[11px] leading-snug text-[#524E47]">
                        Sell pieces & manage shipments
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {mode === 'signup' && role === 'seller' && (
                <div>
                  <label htmlFor="auth-shopname" className="block text-xs font-medium text-[#242321]">
                    Shop / Workshop Name
                  </label>
                  <div className="relative mt-1">
                    <Store
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655C]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-shopname"
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Pampanga Timber Craft"
                      className="w-full rounded-xl border border-[#141413]/20 bg-white py-2.5 pl-9 pr-3 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                    />
                  </div>
                  {errors.shopName && (
                    <p className="mt-1 text-xs text-[#C8521A]">{errors.shopName}</p>
                  )}
                </div>
              )}

              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-medium text-[#242321]">
                    Full Name
                  </label>
                  <div className="relative mt-1">
                    <User
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655C]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={role === 'seller' ? 'Mateo Reyes' : 'Clara Mendoza'}
                      className="w-full rounded-xl border border-[#141413]/20 bg-white py-2.5 pl-9 pr-3 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                    />
                  </div>
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-[#C8521A]">{errors.fullName}</p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#242321]">
                  Email Address
                </label>
                <div className="relative mt-1">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655C]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.ph"
                    className="w-full rounded-xl border border-[#141413]/20 bg-white py-2.5 pl-9 pr-3 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs text-[#C8521A]">{errors.email}</p>}
              </div>

              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-phone" className="block text-xs font-medium text-[#242321]">
                    Mobile Number <span className="text-[#6B655C]">(optional)</span>
                  </label>
                  <div className="relative mt-1">
                    <Phone
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655C]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0917 123 4567"
                      className="w-full rounded-xl border border-[#141413]/20 bg-white py-2.5 pl-9 pr-3 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                    />
                  </div>
                  {errors.phone && <p className="mt-1 text-xs text-[#C8521A]">{errors.phone}</p>}
                </div>
              )}

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#242321]">
                  Password
                </label>
                <div className="relative mt-1">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655C]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                    className="w-full rounded-xl border border-[#141413]/20 bg-white py-2.5 pl-9 pr-10 text-sm text-[#141413] focus:border-[#C8521A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B655C] hover:text-[#141413] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-[#C8521A]">{errors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#141413] px-5 py-3 text-sm font-semibold text-[#FAF8F3] transition-colors hover:bg-[#C8521A] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? mode === 'signup'
                    ? 'Creating Account...'
                    : 'Sending Verification Code...'
                  : mode === 'signup'
                    ? role === 'seller'
                      ? 'Create Seller Account'
                      : 'Create Account'
                    : 'Log In'}
              </button>

              <p className="text-center text-xs text-[#6B655C]">
                {mode === 'signup' ? (
                  <>
                    Already have a FurniCart account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#C8521A] hover:underline cursor-pointer"
                    >
                      Log in
                    </button>
                  </>
                ) : (
                  <>
                    New to FurniCart?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold text-[#C8521A] hover:underline cursor-pointer"
                    >
                      Create an account
                    </button>
                  </>
                )}
              </p>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
