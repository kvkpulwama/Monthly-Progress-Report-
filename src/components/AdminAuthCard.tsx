import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  type User,
} from 'firebase/auth';
import {
  Lock,
  Eye,
  EyeOff,
  MailCheck,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { ADMIN_EMAIL, auth } from '../lib/firebase';

interface AdminAuthCardProps {
  user: User | null;
  isAdmin: boolean;
  signingInGoogle: boolean;
  externalError: string;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onVerifiedRefresh: () => Promise<void>;
  onBackToForm: () => void;
}

type AuthMode = 'signin' | 'create';

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console. Enable it under Authentication → Sign-in method → Email/Password, or use Sign in with Google below.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials or create your admin password first.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email. Switch to Sign In (or click Forgot Password to set/reset your password).';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 8 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete authentication.';
  }
}

export const AdminAuthCard: React.FC<AdminAuthCardProps> = ({
  user,
  isAdmin,
  signingInGoogle,
  externalError,
  onGoogleSignIn,
  onSignOut,
  onVerifiedRefresh,
  onBackToForm,
}) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const isUnverifiedAdminEmail = Boolean(
    user && user.email && user.email.toLowerCase() === ADMIN_EMAIL && !user.emailVerified
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const emailTrim = email.trim().toLowerCase();
    if (!emailTrim || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setErrorMsg('Please enter a valid admin email address.');
      return;
    }

    if (mode === 'create') {
      if (emailTrim !== ADMIN_EMAIL) {
        setErrorMsg(
          'Only the authorized Programme Coordinator account can create admin credentials.'
        );
        return;
      }
      if (password.length < 8) {
        setErrorMsg('Please create a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
      setBusy(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, emailTrim, password);
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Admin account created! A verification link has been sent to your email. Click it, then press "I\'ve Verified — Continue".'
        );
        setPassword('');
        setConfirmPassword('');
      } catch (err) {
        setErrorMsg(mapAuthError(err));
      } finally {
        setBusy(false);
      }
    } else {
      if (!password) {
        setErrorMsg('Please enter your password.');
        return;
      }
      setBusy(true);
      try {
        const cred = await signInWithEmailAndPassword(auth, emailTrim, password);
        if (cred.user.email?.toLowerCase() === ADMIN_EMAIL && !cred.user.emailVerified) {
          setInfoMsg(
            'Signed in, but your email is not verified yet. Please click the verification link in your inbox.'
          );
        }
      } catch (err) {
        setErrorMsg(mapAuthError(err));
      } finally {
        setBusy(false);
      }
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    const emailTrim = email.trim().toLowerCase();
    if (!emailTrim || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setErrorMsg('Enter your admin email above first, then click Forgot Password.');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, emailTrim);
      setInfoMsg(`Password reset email sent to ${emailTrim}. Check your inbox.`);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await sendEmailVerification(user);
      setInfoMsg('Verification email resent. Please check your inbox and spam folder.');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await onVerifiedRefresh();
      if (auth.currentUser && !auth.currentUser.emailVerified) {
        setErrorMsg('Email is still not verified. Please click the link in your inbox first.');
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const combinedError = errorMsg || externalError;
  const inputCls =
    'w-full h-10 px-3 text-sm bg-white border border-[#d5dad5] rounded-md text-[#151b18] placeholder:text-[#8b948e] focus:outline-none focus:border-[#14532d] focus:ring-2 focus:ring-[#14532d]/15';

  return (
    <div className="max-w-md mx-auto bg-white border border-[#e2e5e2] rounded-lg p-6 sm:p-8 mt-8 space-y-5 shadow-xs">
      <div className="space-y-1.5">
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-[#edf3ef] text-[#14532d] mb-1">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="text-lg font-semibold text-[#151b18]">Admin Portal Access</h1>
        <p className="text-xs text-[#535e58] leading-relaxed">
          Restricted to the authorized Programme Coordinator. Sign in with your admin credentials to view submissions, consolidated reports, Excel/CSV exports, and reminders.
        </p>
      </div>

      {/* Mode Switch Tabs */}
      {!isUnverifiedAdminEmail && (
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#f2f4f2] rounded-md">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg('');
              setInfoMsg('');
            }}
            className={`py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
              mode === 'signin'
                ? 'bg-white text-[#14532d] shadow-xs'
                : 'text-[#535e58] hover:text-[#151b18]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('create');
              setErrorMsg('');
              setInfoMsg('');
            }}
            className={`py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
              mode === 'create'
                ? 'bg-white text-[#14532d] shadow-xs'
                : 'text-[#535e58] hover:text-[#151b18]'
            }`}
          >
            Create Credentials
          </button>
        </div>
      )}

      {user && !isAdmin && !isUnverifiedAdminEmail && (
        <div className="flex items-start gap-2 text-xs text-[#92400e] bg-[#fffbeb] border border-[#f59e0b]/40 rounded-md px-3 py-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Signed in as <strong>{user.email}</strong>, which does not have coordinator access.
          </span>
        </div>
      )}

      {combinedError && (
        <div className="flex items-start gap-2 text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#dc2626]/30 rounded-md px-3 py-2.5 leading-relaxed">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{combinedError}</span>
        </div>
      )}

      {infoMsg && (
        <div className="flex items-start gap-2 text-xs text-[#14532d] bg-[#edf3ef] border border-[#b7d0bf] rounded-md px-3 py-2.5 leading-relaxed">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{infoMsg}</span>
        </div>
      )}

      {isUnverifiedAdminEmail ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 text-xs text-[#3b443f] bg-[#f7f8f7] border border-[#e2e5e2] rounded-md p-3.5 leading-relaxed">
            <MailCheck className="w-4 h-4 text-[#14532d] shrink-0 mt-0.5" />
            <div>
              Please verify <strong>{user?.email}</strong> by clicking the verification link sent to your inbox, then click below to enter the Admin Portal.
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleCheckVerified}
            className="w-full py-2.5 px-4 text-sm font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Checking...' : "I've Verified — Continue"}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleResendVerification}
              className="flex-1 py-2 px-3 text-xs font-medium border border-[#d5dad5] rounded-md text-[#151b18] hover:bg-[#f4f6f4] cursor-pointer"
            >
              Resend Email
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex-1 py-2 px-3 text-xs font-medium border border-[#d5dad5] rounded-md text-[#535e58] hover:bg-[#f4f6f4] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#3b443f] mb-1">
              Admin Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter authorized admin email"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3b443f] mb-1">
              {mode === 'create' ? 'Create Password (min. 8 characters)' : 'Password'}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'create' ? 'Choose a strong password' : 'Enter password'}
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b756f] hover:text-[#151b18] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'create' && (
            <div>
              <label className="block text-xs font-medium text-[#3b443f] mb-1">
                Confirm Password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className={inputCls}
              />
            </div>
          )}

          {mode === 'signin' && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={handleForgotPassword}
                className="text-[11px] font-medium text-[#14532d] hover:underline cursor-pointer"
              >
                Forgot / Set Password?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || signingInGoogle}
            className="w-full py-2.5 px-4 text-sm font-semibold bg-[#14532d] text-white rounded-md hover:bg-[#0f3f22] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {busy
              ? mode === 'create'
                ? 'Creating Account...'
                : 'Signing In...'
              : mode === 'create'
                ? 'Create Admin Credentials'
                : 'Sign In to Admin Portal'}
          </button>
        </form>
      )}

      {/* Divider + Google fallback */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-[#e2e5e2]" />
        <span className="text-[11px] text-[#6b756f] font-medium">or</span>
        <div className="flex-1 h-px bg-[#e2e5e2]" />
      </div>

      <button
        type="button"
        disabled={signingInGoogle || busy}
        onClick={onGoogleSignIn}
        className="w-full py-2.5 px-4 text-xs font-semibold bg-white border border-[#cfd5cf] text-[#151b18] rounded-md hover:bg-[#f4f6f4] disabled:opacity-50 transition-colors cursor-pointer"
      >
        {signingInGoogle ? 'Signing in...' : 'Sign in with Google Account'}
      </button>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onBackToForm}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#535e58] hover:text-[#151b18] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Report Form
        </button>
        {user && !isAdmin && !isUnverifiedAdminEmail && (
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-medium text-[#535e58] hover:text-[#151b18] cursor-pointer"
          >
            Sign out
          </button>
        )}
      </div>
    </div>
  );
};
