import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api, getApiOrigin } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { usePortalTransition } from '../../context/PortalTransitionContext';

export function GoogleSignInButton({
  rememberMe = true,
  onError,
  onSuccess,
  label = 'Continue with Google',
}: {
  rememberMe?: boolean;
  onError: (message: string) => void;
  onSuccess?: () => void;
  label?: string;
}) {
  const { authConfig, refreshUser, setAuthenticatedUser } = useAuth();
  const { setPortalPhase, enterWorkspaceWithPortal } = usePortalTransition();
  const [pending, setPending] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const popupOriginRef = useRef<string | null>(null);
  const closePollRef = useRef<number | null>(null);
  const settledRef = useRef(false);

  const cleanupTimers = () => {
    if (closePollRef.current !== null) {
      window.clearInterval(closePollRef.current);
      closePollRef.current = null;
    }
  };

  useEffect(() => {
    const allowedOrigins = new Set<string>([window.location.origin, getApiOrigin()]);
    if (authConfig.backendOrigin) {
      try {
        allowedOrigins.add(new URL(authConfig.backendOrigin).origin);
      } catch {
        // ignore invalid backendOrigin
      }
    }

    const handleMessage = async (event: MessageEvent) => {
      const origin = event.origin;
      if (
        !allowedOrigins.has(origin) &&
        origin !== popupOriginRef.current &&
        !origin.endsWith('.run.app') &&
        !origin.includes('localhost') &&
        !origin.includes('127.0.0.1')
      ) {
        return;
      }

      if (event.data?.type === 'GOOGLE_AUTH_SUCCESS') {
        settledRef.current = true;
        cleanupTimers();
        try {
          if (typeof event.data.handoffToken === 'string' && event.data.handoffToken) {
            const res = await api.auth.exchangeGoogleHandoff(
              event.data.handoffToken,
              typeof event.data.rememberMe === 'boolean' ? event.data.rememberMe : rememberMe
            );
            enterWorkspaceWithPortal(() => {
              setAuthenticatedUser(res.user);
              onSuccess?.();
            });
          } else {
            enterWorkspaceWithPortal(async () => {
              const user = await refreshUser();
              if (user) {
                onSuccess?.();
              } else {
                onError('Session could not be established after Google sign-in.');
              }
            });
          }
        } catch (err) {
          setPortalPhase('idle');
          onError(err instanceof Error ? err.message : 'Unable to finalize Google sign-in.');
        } finally {
          setPending(false);
        }
      } else if (event.data?.type === 'GOOGLE_AUTH_ERROR') {
        settledRef.current = true;
        cleanupTimers();
        setPortalPhase('idle');
        setPending(false);
        onError(typeof event.data.error === 'string' ? event.data.error : 'Google authentication failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      cleanupTimers();
    };
  }, [
    authConfig.backendOrigin,
    enterWorkspaceWithPortal,
    onError,
    onSuccess,
    refreshUser,
    rememberMe,
    setAuthenticatedUser,
    setPortalPhase,
  ]);

  const handleGoogleClick = async () => {
    onError('');
    setPending(true);
    setPortalPhase('activating');
    settledRef.current = false;

    try {
      const { url, redirectUri } = await api.auth.getGoogleAuthUrl(rememberMe);
      try {
        popupOriginRef.current = redirectUri ? new URL(redirectUri).origin : null;
      } catch {
        popupOriginRef.current = null;
      }
      const width = 520;
      const height = 640;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

      const popup = window.open(
        url,
        'knowsphere_google_oauth',
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
      );

      if (!popup) {
        setPortalPhase('idle');
        setPending(false);
        onError('Popup was blocked by your browser. Please allow popups for this site and try again.');
        return;
      }

      popupRef.current = popup;
      cleanupTimers();
      closePollRef.current = window.setInterval(() => {
        if (popupRef.current && popupRef.current.closed) {
          cleanupTimers();
          if (!settledRef.current) {
            setPortalPhase('idle');
            setPending(false);
            onError('Google sign-in window was closed before completing.');
          }
        }
      }, 450);
    } catch (err) {
      setPortalPhase('idle');
      setPending(false);
      onError(err instanceof Error ? err.message : 'Could not initiate Google Sign-In.');
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleClick}
      disabled={pending}
      className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm flex items-center justify-center gap-3 border border-cyan-300/45 shadow-[0_0_24px_rgba(56,189,248,0.22)] hover:shadow-[0_0_30px_rgba(56,189,248,0.36)] transition-all duration-200 disabled:opacity-65 cursor-pointer"
    >
      {pending ? (
        <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
      ) : (
        <svg className="w-4.5 h-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.22 1.15-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.04 21.15 7.21 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.03 14c-.25-.72-.39-1.49-.39-2.29s.14-1.57.39-2.29V6.28H1.02A11.98 11.98 0 0 0 0 11.71c0 1.94.46 3.77 1.02 5.43L5.03 14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.5-3.5C18.07 1.14 15.3 0 12 0 7.21 0 3.04 2.85 1.02 6.28l4.01 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
          />
        </svg>
      )}
      <span className="whitespace-nowrap">{pending ? 'Connecting to Google...' : label}</span>
    </button>
  );
}
