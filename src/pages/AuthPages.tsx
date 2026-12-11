import { useState } from 'react';
import { api } from '../lib/api';
import { firebaseEnabled, signInWithGoogle } from '../lib/firebase';
import type { UserAccount } from '../types';

interface AuthSuccessHandler {
  onAuthSuccess: (user: UserAccount) => void;
  onNavigate: (path: string) => void;
}

export function LoginPage({ onAuthSuccess, onNavigate }: AuthSuccessHandler) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
      const res = await api.me();
      if (!res.user) {
        throw new Error('Unable to verify your Google session.');
      }
      onAuthSuccess(res.user);
      onNavigate('/recommendations');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in with Google.'
      );
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.login({ email, password });
      onAuthSuccess(res.user);
      onNavigate('/recommendations');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <p className="font-mono-tabular text-xs tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
        Member Access
      </p>
      <h1 className="mt-2 font-editorial text-4xl font-medium text-[#161514] dark:text-[#F3F1EC]">
        Sign In
      </h1>
      <p className="mt-2 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
        Enter your credentials or continue with Google to access your rating
        ledger and personalised recommendations.
      </p>

      {firebaseEnabled && (
        <div className="mt-8">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleSubmitting || submitting}
            className="flex w-full items-center justify-center gap-3 border border-[#DDD7CC] bg-[#EFECE5] px-5 py-3 text-xs font-medium tracking-wide text-[#161514] transition-colors hover:border-[#8C6834] disabled:opacity-50 dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0"
            >
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.29A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.78 1.28 5.39l4-3.1Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
              />
            </svg>
            <span>
              {googleSubmitting
                ? 'Connecting to Google…'
                : 'Continue with Google'}
            </span>
          </button>

          <div className="mt-6 flex items-center gap-3 text-[11px] text-[#5E5A53] dark:text-[#BFD2EA]">
            <span className="h-px flex-1 bg-[#DDD7CC] dark:bg-[#2B518A]" />
            <span>or sign in with email</span>
            <span className="h-px flex-1 bg-[#DDD7CC] dark:bg-[#2B518A]" />
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            className="border border-[#A63A32]/50 bg-[#A63A32]/10 p-4 text-xs text-[#161514] dark:text-[#F3F1EC]"
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-2 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:focus:border-[#E6C690]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
            >
              Password
            </label>
            <a
              href="/forgot-password"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/forgot-password');
              }}
              className="text-xs text-[#5E5A53] underline-offset-4 hover:text-[#161514] hover:underline dark:text-[#BFD2EA] dark:hover:text-[#F3F1EC]"
            >
              Reset password
            </a>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-2 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:focus:border-[#E6C690]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-[#161514] px-5 py-3 text-xs font-medium tracking-wide text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] disabled:opacity-50 dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
        >
          {submitting ? 'Verifying credentials…' : 'Sign In'}
        </button>
      </form>

      <p className="mt-8 border-t border-[#DDD7CC] pt-6 text-xs text-[#5E5A53] dark:border-[#2B518A] dark:text-[#BFD2EA]">
        New to watchlistd?{' '}
        <a
          href="/register"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/register');
          }}
          className="font-medium text-[#161514] underline underline-offset-4 dark:text-[#F3F1EC]"
        >
          Establish an account
        </a>
        .
      </p>
    </div>
  );
}

export function RegisterPage({ onAuthSuccess, onNavigate }: AuthSuccessHandler) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const handleGoogleRegister = async () => {
    setError(null);
    if (!ageConfirmed) {
      setError(
        'Under India’s DPDP Act, 2023, you must confirm that you are at least 18 years of age or registering with verifiable parental or guardian consent.'
      );
      return;
    }
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
      const res = await api.me();
      if (!res.user) {
        throw new Error('Unable to complete Google registration.');
      }
      onAuthSuccess(res.user);
      onNavigate('/recommendations');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to register with Google.'
      );
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!ageConfirmed) {
      setError(
        'Under India’s DPDP Act, 2023, you must confirm that you are at least 18 years of age or registering with verifiable parental or guardian consent.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.register({
        displayName,
        email,
        password,
        ageConfirmed,
      });
      onAuthSuccess(res.user);
      onNavigate('/recommendations');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete registration.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <p className="font-mono-tabular text-xs tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
        Membership
      </p>
      <h1 className="mt-2 font-editorial text-4xl font-medium text-[#161514] dark:text-[#F3F1EC]">
        Establish Account
      </h1>
      <p className="mt-2 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
        Record your film ratings, export your data at any time, and build a
        personal recommendation ledger.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            className="border border-[#A63A32]/50 bg-[#A63A32]/10 p-4 text-xs text-[#161514] dark:text-[#F3F1EC]"
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="register-name"
            className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
          >
            Display name
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-2 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:focus:border-[#E6C690]"
          />
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
          >
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-2 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:focus:border-[#E6C690]"
          />
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
          >
            Password
          </label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-2 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:focus:border-[#E6C690]"
          />
          <p className="mt-1.5 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
            Minimum 8 characters. Salted and hashed on the server.
          </p>
        </div>

        <div className="flex items-start gap-3 pt-1">
          <input
            id="register-age"
            type="checkbox"
            checked={ageConfirmed}
            onChange={(e) => setAgeConfirmed(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[#8C6834] dark:accent-[#E6C690]"
          />
          <label
            htmlFor="register-age"
            className="text-xs leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]"
          >
            I confirm that I am at least 18 years of age (or registering with
            verifiable parental or lawful guardian consent under India&rsquo;s
            DPDP Act, 2023) and accept the{' '}
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/terms');
              }}
              className="underline hover:text-[#161514] dark:hover:text-[#F3F1EC]"
            >
              Terms of Service
            </a>{' '}
            and{' '}
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy');
              }}
              className="underline hover:text-[#161514] dark:hover:text-[#F3F1EC]"
            >
              Privacy Policy
            </a>
            .
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting || googleSubmitting}
          className="w-full bg-[#161514] px-5 py-3 text-xs font-medium tracking-wide text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] disabled:opacity-50 dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
        >
          {submitting ? 'Establishing account…' : 'Create Account'}
        </button>

        {firebaseEnabled && (
          <button
            type="button"
            onClick={handleGoogleRegister}
            disabled={googleSubmitting || submitting}
            className="w-full border border-[#DDD7CC] bg-[#EFECE5] px-5 py-3 text-xs font-medium tracking-wide text-[#161514] transition-colors hover:border-[#8C6834] disabled:opacity-50 dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
          >
            {googleSubmitting
              ? 'Connecting to Google…'
              : 'Continue with Google'}
          </button>
        )}
      </form>

      <p className="mt-8 border-t border-[#DDD7CC] pt-6 text-xs text-[#5E5A53] dark:border-[#2B518A] dark:text-[#BFD2EA]">
        Already hold an account?{' '}
        <a
          href="/login"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/login');
          }}
          className="font-medium text-[#161514] underline underline-offset-4 dark:text-[#F3F1EC]"
        >
          Sign in
        </a>
        .
      </p>
    </div>
  );
}

export function ForgotPasswordPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setIssuedToken(null);
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(email);
      setNotice(res.message);
      if (res.previewResetToken) {
        setIssuedToken(res.previewResetToken);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to initiate password reset.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <p className="font-mono-tabular text-xs tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
        Account Recovery
      </p>
      <h1 className="mt-2 font-editorial text-4xl font-medium text-[#161514] dark:text-[#F3F1EC]">
        Reset Password
      </h1>
      <p className="mt-2 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
        Request a single-use recovery token hashed on the server and valid for
        one hour.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            className="border border-[#A63A32]/50 bg-[#A63A32]/10 p-4 text-xs"
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="border border-[#8C6834]/40 bg-[#EFECE5] p-4 text-xs leading-relaxed dark:border-[#E6C690]/40 dark:bg-[#17386A]"
          >
            <p>{notice}</p>
            {issuedToken && (
              <div className="mt-3 border-t border-[#DDD7CC] pt-3 dark:border-[#2B518A]">
                <p className="text-[#5E5A53] dark:text-[#BFD2EA]">
                  Local mail transport is inactive. Use this single-use token to
                  complete recovery:
                </p>
                <p className="mt-1 break-all font-mono-tabular text-[11px] text-[#8C6834] dark:text-[#E6C690]">
                  {issuedToken}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      `/reset-password?token=${encodeURIComponent(issuedToken)}`
                    )
                  }
                  className="mt-3 underline underline-offset-4 hover:text-[#161514] dark:hover:text-[#F3F1EC]"
                >
                  Proceed to password replacement
                </button>
              </div>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="forgot-email"
            className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
          >
            Registered email address
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-2 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-[#161514] px-5 py-3 text-xs font-medium text-[#F7F4EE] disabled:opacity-50 dark:bg-[#F3F1EC] dark:text-[#102B54]"
        >
          {submitting ? 'Issuing token…' : 'Issue Recovery Token'}
        </button>
      </form>
    </div>
  );
}

export function ResetPasswordPage({
  initialToken,
  onNavigate,
}: {
  initialToken: string;
  onNavigate: (path: string) => void;
}) {
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await api.resetPassword(token, newPassword);
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <p className="font-mono-tabular text-xs tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
        Account Recovery
      </p>
      <h1 className="mt-2 font-editorial text-4xl font-medium text-[#161514] dark:text-[#F3F1EC]">
        Set New Password
      </h1>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            className="border border-[#A63A32]/50 bg-[#A63A32]/10 p-4 text-xs"
          >
            {error}
          </div>
        )}
        {message && (
          <div
            role="status"
            className="border border-[#8C6834]/40 bg-[#EFECE5] p-4 text-xs dark:border-[#E6C690]/40 dark:bg-[#17386A]"
          >
            <p>{message}</p>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="mt-3 font-medium underline underline-offset-4"
            >
              Continue to Sign In
            </button>
          </div>
        )}

        <div>
          <label
            htmlFor="reset-token"
            className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
          >
            Single-use recovery token
          </label>
          <input
            id="reset-token"
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="mt-2 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 font-mono-tabular text-xs text-[#161514] dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
          />
        </div>

        <div>
          <label
            htmlFor="reset-password"
            className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
          >
            New password
          </label>
          <input
            id="reset-password"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="mt-2 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-[#161514] px-5 py-3 text-xs font-medium text-[#F7F4EE] disabled:opacity-50 dark:bg-[#F3F1EC] dark:text-[#102B54]"
        >
          {submitting ? 'Updating password…' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
