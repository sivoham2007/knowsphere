import React, { useState } from 'react';
import { Eye, EyeOff, Mail, Lock, ArrowRight, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthViewMode } from '../../types';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { usePortalTransition } from '../../context/PortalTransitionContext';
import { useToast } from '../ui/ToastProvider';
import { AuthShell } from './AuthShell';
import { GoogleSignInButton } from './GoogleSignInButton';

export function LoginPage({
  onSwitchView,
  initialEmail = '',
}: {
  onSwitchView: (view: AuthViewMode, email?: string) => void;
  initialEmail?: string;
}) {
  const { setAuthenticatedUser } = useAuth();
  const { setPortalPhase, enterWorkspaceWithPortal } = usePortalTransition();
  const { pushToast } = useToast();

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResendSuccess('');
    setNeedsVerificationEmail('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setSubmitting(true);
    setPortalPhase('activating');
    try {
      const { user } = await api.auth.login({
        email: trimmedEmail,
        password,
        rememberMe,
      });
      enterWorkspaceWithPortal(() => {
        setAuthenticatedUser(user);
        pushToast({
          title: `Welcome back, ${user.full_name}`,
          description: 'Your KnowSphere 3D workspace is ready.',
          variant: 'success',
        });
      });
    } catch (err) {
      setPortalPhase('idle');
      if (err instanceof ApiError && err.data?.requiresVerification) {
        setNeedsVerificationEmail(String(err.data.email || trimmedEmail));
      }
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    const target = needsVerificationEmail || email.trim();
    if (!target) return;
    setResending(true);
    setResendSuccess('');
    try {
      const res = await api.auth.resendVerification(target);
      setResendSuccess(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      title="Welcome Back!"
      subtitle="Sign in to continue to your workspace."
    >
      <div className="space-y-5">
        {/* Prominent Google Sign-In Button */}
        <GoogleSignInButton
          rememberMe={rememberMe}
          onError={(msg) => setError(msg)}
          onSuccess={() => {
            pushToast({
              title: 'Signed in with Google',
              description: 'Your KnowSphere 3D workspace is unlocked.',
              variant: 'success',
            });
          }}
        />

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-blue-500/20" />
          <span className="px-3 text-xs text-slate-400 shrink-0">or sign in with email</span>
          <div className="flex-grow border-t border-blue-500/20" />
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs space-y-2"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {needsVerificationEmail && (
              <div className="pl-6">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resending}
                  className="text-cyan-300 hover:text-cyan-200 font-medium underline underline-offset-2 disabled:opacity-60"
                >
                  {resending ? 'Sending verification link...' : 'Resend verification email'}
                </button>
              </div>
            )}
          </div>
        )}

        {resendSuccess && (
          <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{resendSuccess}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-email"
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
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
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
          </div>

          <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-blue-500/40 bg-[#0b132b] text-cyan-400 focus:ring-cyan-400 focus:ring-offset-0"
              />
              <span>Remember me (30 days)</span>
            </label>

            <button
              type="button"
              onClick={() => onSwitchView('forgot-password', email.trim())}
              className="text-cyan-400 hover:text-cyan-300 font-medium transition-colors whitespace-nowrap"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:via-blue-400 hover:to-violet-500 text-white text-sm font-semibold shadow-[0_0_26px_rgba(56,189,248,0.42)] hover:shadow-[0_0_36px_rgba(56,189,248,0.62)] transition-all flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Activating Portal...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-blue-500/15 text-center text-xs text-slate-400">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={() => onSwitchView('register', email.trim())}
            className="text-cyan-400 hover:text-cyan-300 font-semibold transition-colors"
          >
            Create Account
          </button>
        </div>
      </div>
    </AuthShell>
  );
}
