import React, { useState } from 'react';
import { Lock, Eye, EyeOff, KeyRound, ArrowLeft, ArrowRight, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthViewMode } from '../../types';
import { api } from '../../lib/api';
import { useToast } from '../ui/ToastProvider';
import { AuthShell } from './AuthShell';
import { evaluatePasswordStrength, PasswordStrengthMeter } from './PasswordStrengthMeter';

export function ResetPasswordPage({
  onSwitchView,
  initialToken = '',
}: {
  onSwitchView: (view: AuthViewMode, email?: string) => void;
  initialToken?: string;
}) {
  const { pushToast } = useToast();

  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneMessage, setDoneMessage] = useState('');

  const strength = evaluatePasswordStrength(password);
  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token.trim()) {
      setError('A valid password reset token is required.');
      return;
    }
    if (!strength.isStrong) {
      setError('Please choose a strong password meeting all criteria.');
      return;
    }
    if (password !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.auth.resetPassword({
        token: token.trim(),
        password,
        confirmPassword,
      });
      setDoneMessage(res.message);
      pushToast({
        title: 'Password updated',
        description: 'Sign in with your new password.',
        variant: 'success',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset Password"
      subtitle="Choose a strong new password for your KnowSphere 3D account."
    >
      <div className="space-y-5">
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {doneMessage ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{doneMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => onSwitchView('login')}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 text-white text-sm font-semibold shadow-[0_0_24px_rgba(56,189,248,0.35)] flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Return to Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {!initialToken && (
              <div>
                <label htmlFor="reset-token" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Reset Token
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-token"
                    type="text"
                    required
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Paste reset token from your email"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-blue-500/25 bg-[#0b132b]/85 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 transition-all"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="reset-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reset-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-blue-500/25 bg-[#0b132b]/85 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 transition-all"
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
              <label htmlFor="reset-confirm" className="block text-xs font-medium text-slate-300 mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reset-confirm"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className={`w-full pl-10 pr-11 py-2.5 rounded-xl border bg-[#0b132b]/85 text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all ${
                    confirmPassword && !passwordsMatch
                      ? 'border-rose-500/60 focus:border-rose-400'
                      : 'border-blue-500/25 focus:border-cyan-400'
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
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:to-violet-500 text-white text-sm font-semibold shadow-[0_0_24px_rgba(56,189,248,0.35)] transition-all flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <>
                  <span>Update Password</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-blue-500/15 text-xs">
          <button
            type="button"
            onClick={() => onSwitchView('login')}
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </button>
        </div>
      </div>
    </AuthShell>
  );
}
