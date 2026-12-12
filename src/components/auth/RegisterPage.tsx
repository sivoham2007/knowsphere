import React, { useState } from 'react';
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  MailCheck,
} from 'lucide-react';
import { AuthViewMode } from '../../types';
import { api } from '../../lib/api';
import { useToast } from '../ui/ToastProvider';
import { AuthShell } from './AuthShell';
import { GoogleSignInButton } from './GoogleSignInButton';
import { evaluatePasswordStrength, PasswordStrengthMeter } from './PasswordStrengthMeter';

export function RegisterPage({
  onSwitchView,
  initialEmail = '',
}: {
  onSwitchView: (view: AuthViewMode, email?: string) => void;
  initialEmail?: string;
}) {
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Post-registration email verification state
  const [verificationSentTo, setVerificationSentTo] = useState('');
  const [resending, setResending] = useState(false);
  const [resendInfo, setResendInfo] = useState('');

  const strength = evaluatePasswordStrength(password);
  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!strength.isStrong) {
      setError('Please choose a strong password meeting all five criteria.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.auth.register({
        fullName: trimmedName,
        email: trimmedEmail,
        password,
        confirmPassword,
      });
      setVerificationSentTo(res.email || trimmedEmail);
      pushToast({
        title: 'Verification email sent',
        description: `Check ${trimmedEmail} to activate your workspace.`,
        variant: 'success',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!verificationSentTo) return;
    setResending(true);
    setResendInfo('');
    setError('');
    try {
      const res = await api.auth.resendVerification(verificationSentTo);
      setResendInfo(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  if (verificationSentTo) {
    return (
      <AuthShell
        title="Verify Your Email"
        subtitle="One quick step before entering your Knowledge Base workspace."
      >
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-cyan-400/30 bg-cyan-500/10 flex items-start gap-3">
            <MailCheck className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-200 leading-relaxed">
              We sent a verification link to{' '}
              <span className="font-semibold text-white">{verificationSentTo}</span>. Open your inbox and click the link
              to verify your account.
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {resendInfo && (
            <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{resendInfo}</span>
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onSwitchView('login', verificationSentTo)}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 text-white text-sm font-semibold shadow-[0_0_20px_rgba(56,189,248,0.3)] cursor-pointer"
            >
              Continue to Sign In
            </button>

            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="w-full py-2.5 px-4 rounded-xl border border-blue-500/25 text-xs font-medium text-slate-300 hover:border-cyan-400/50 hover:text-white transition-colors disabled:opacity-60 cursor-pointer"
            >
              {resending ? 'Sending...' : 'Resend Verification Email'}
            </button>

            <button
              type="button"
              onClick={() => onSwitchView('verify-email', verificationSentTo)}
              className="text-xs text-cyan-400 hover:text-cyan-300 pt-1"
            >
              Have a verification token? Verify manually
            </button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create Account"
      subtitle="Set up your personal KnowSphere 3D Knowledge Base workspace."
    >
      <div className="space-y-5">
        <GoogleSignInButton
          rememberMe={true}
          onError={(msg) => setError(msg)}
          onSuccess={() => {
            pushToast({
              title: 'Account ready',
              description: 'Welcome to KnowSphere 3D!',
              variant: 'success',
            });
          }}
        />

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-blue-500/20" />
          <span className="px-3 text-xs text-slate-400 shrink-0">or register with email</span>
          <div className="flex-grow border-t border-blue-500/20" />
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="register-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-blue-500/25 bg-[#0b132b]/85 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:shadow-[0_0_16px_rgba(56,189,248,0.2)] transition-all"
              />
            </div>
          </div>

          <div>
            <label htmlFor="register-email" className="block text-xs font-medium text-slate-300 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-blue-500/25 bg-[#0b132b]/85 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:shadow-[0_0_16px_rgba(56,189,248,0.2)] transition-all"
              />
            </div>
          </div>

          <div>
            <label htmlFor="register-password" className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-blue-500/25 bg-[#0b132b]/85 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:shadow-[0_0_16px_rgba(56,189,248,0.2)] transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-cyan-300 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordStrengthMeter password={password} />
          </div>

          <div>
            <label htmlFor="register-confirm" className="block text-xs font-medium text-slate-300 mb-1.5">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="register-confirm"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className={`w-full pl-10 pr-11 py-2.5 rounded-xl border bg-[#0b132b]/85 text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all ${
                  confirmPassword && !passwordsMatch
                    ? 'border-rose-500/60 focus:border-rose-400'
                    : 'border-blue-500/25 focus:border-cyan-400 focus:shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-cyan-300 transition-colors"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {confirmPassword && (
              <div className={`mt-1 text-[11px] ${passwordsMatch ? 'text-emerald-400' : 'text-rose-400'}`}>
                {passwordsMatch ? 'Passwords match' : 'Passwords do not match'}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:to-violet-500 text-white text-sm font-semibold shadow-[0_0_24px_rgba(56,189,248,0.35)] transition-all flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer mt-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-blue-500/15 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onSwitchView('login', email.trim())}
            className="text-cyan-400 hover:text-cyan-300 font-semibold transition-colors"
          >
            Sign In
          </button>
        </div>
      </div>
    </AuthShell>
  );
}
