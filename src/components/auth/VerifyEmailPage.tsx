import React, { useEffect, useState } from 'react';
import { KeyRound, ArrowLeft, ArrowRight, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthViewMode } from '../../types';
import { api } from '../../lib/api';
import { useToast } from '../ui/ToastProvider';
import { AuthShell } from './AuthShell';

export function VerifyEmailPage({
  onSwitchView,
  initialToken = '',
  initialEmail = '',
}: {
  onSwitchView: (view: AuthViewMode, email?: string) => void;
  initialToken?: string;
  initialEmail?: string;
}) {
  const { pushToast } = useToast();
  const [token, setToken] = useState(initialToken);
  const [verifying, setVerifying] = useState(Boolean(initialToken));
  const [verifiedEmail, setVerifiedEmail] = useState(initialEmail);
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');

  const runVerification = async (tok: string) => {
    setError('');
    setSuccessMsg('');
    if (!tok.trim()) {
      setError('Please enter your verification token.');
      return;
    }
    setVerifying(true);
    try {
      const res = await api.auth.verifyEmail(tok.trim());
      setVerifiedEmail(res.email || initialEmail);
      setSuccessMsg(res.message);
      pushToast({
        title: 'Email verified',
        description: 'Your KnowSphere 3D account is now active.',
        variant: 'success',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (initialToken) {
      runVerification(initialToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialToken]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runVerification(token);
  };

  return (
    <AuthShell
      title="Email Verification"
      subtitle="Confirm your email address to unlock your KnowSphere 3D workspace."
    >
      <div className="space-y-5">
        {verifying && (
          <div className="p-4 rounded-xl border border-blue-500/25 bg-[#0b132b]/85 flex items-center gap-3 text-xs text-slate-200">
            <Loader2 className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
            <span>Verifying your email address...</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => onSwitchView('login', verifiedEmail)}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 text-white text-sm font-semibold shadow-[0_0_24px_rgba(56,189,248,0.35)] flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Continue to Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          !verifying && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="verify-token" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Verification Token
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="verify-token"
                    type="text"
                    required
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Paste verification token from your email"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-blue-500/25 bg-[#0b132b]/85 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 text-white text-sm font-semibold shadow-[0_0_24px_rgba(56,189,248,0.35)] flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Verify Email</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )
        )}

        <div className="pt-2 border-t border-blue-500/15 text-xs">
          <button
            type="button"
            onClick={() => onSwitchView('login', verifiedEmail)}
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
