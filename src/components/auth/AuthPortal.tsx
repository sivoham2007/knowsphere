import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthViewMode } from '../../types';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';
import { VerifyEmailPage } from './VerifyEmailPage';

export function AuthPortal({
  initialView = 'login',
  onBackToHome,
}: {
  initialView?: AuthViewMode;
  onBackToHome?: () => void;
}) {
  const [view, setView] = useState<AuthViewMode>(initialView);
  const [prefillEmail, setPrefillEmail] = useState('');
  const [urlToken, setUrlToken] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authParam = params.get('auth');
    const tokenParam = params.get('token') || '';

    if (authParam === 'verify') {
      setUrlToken(tokenParam);
      setView('verify-email');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (authParam === 'reset') {
      setUrlToken(tokenParam);
      setView('reset-password');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (authParam === 'register') {
      setView('register');
    } else if (authParam === 'forgot') {
      setView('forgot-password');
    } else {
      setView(initialView);
    }
  }, [initialView]);

  const handleSwitchView = (nextView: AuthViewMode, email?: string) => {
    if (typeof email === 'string') {
      setPrefillEmail(email);
    }
    if (nextView !== 'reset-password' && nextView !== 'verify-email') {
      setUrlToken('');
    }
    setView(nextView);
  };

  return (
    <div className="relative">
      {onBackToHome && (
        <button
          type="button"
          onClick={onBackToHome}
          className="fixed top-5 left-5 z-30 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-blue-500/30 bg-[#060b20]/92 text-xs font-medium text-slate-200 hover:border-cyan-400/55 hover:text-cyan-200 transition-all cursor-pointer shadow-[0_0_20px_rgba(37,99,235,0.2)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </button>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={view}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          {view === 'login' && (
            <LoginPage onSwitchView={handleSwitchView} initialEmail={prefillEmail} />
          )}
          {view === 'register' && (
            <RegisterPage onSwitchView={handleSwitchView} initialEmail={prefillEmail} />
          )}
          {view === 'forgot-password' && (
            <ForgotPasswordPage onSwitchView={handleSwitchView} initialEmail={prefillEmail} />
          )}
          {view === 'reset-password' && (
            <ResetPasswordPage onSwitchView={handleSwitchView} initialToken={urlToken} />
          )}
          {view === 'verify-email' && (
            <VerifyEmailPage
              onSwitchView={handleSwitchView}
              initialToken={urlToken}
              initialEmail={prefillEmail}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
