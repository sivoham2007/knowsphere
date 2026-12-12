import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { MultiversePortalPhase } from '../components/three/MultiversePortal3D';

interface PortalTransitionContextValue {
  portalPhase: MultiversePortalPhase;
  setPortalPhase: (phase: MultiversePortalPhase) => void;
  enterWorkspaceWithPortal: (commitAuth: () => void) => void;
}

const PortalTransitionContext = createContext<PortalTransitionContextValue>({
  portalPhase: 'idle',
  setPortalPhase: () => {},
  enterWorkspaceWithPortal: (commitAuth) => commitAuth(),
});

export function PortalTransitionProvider({ children }: { children: React.ReactNode }) {
  const [portalPhase, setPortalPhase] = useState<MultiversePortalPhase>('idle');
  const [warpFlashVisible, setWarpFlashVisible] = useState(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const enterWorkspaceWithPortal = useCallback(
    (commitAuth: () => void) => {
      clearTimers();
      setPortalPhase('entering');

      const reduced =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

      if (reduced) {
        commitAuth();
        setPortalPhase('idle');
        return;
      }

      const flashTimer = window.setTimeout(() => {
        setWarpFlashVisible(true);
      }, 280);

      const commitTimer = window.setTimeout(() => {
        commitAuth();
      }, 640);

      const settleTimer = window.setTimeout(() => {
        setWarpFlashVisible(false);
        setPortalPhase('idle');
      }, 980);

      timersRef.current.push(flashTimer, commitTimer, settleTimer);
    },
    [clearTimers]
  );

  return (
    <PortalTransitionContext.Provider
      value={{ portalPhase, setPortalPhase, enterWorkspaceWithPortal }}
    >
      {children}

      {/* Cinematic Hyper-Portal Transition Overlay */}
      <AnimatePresence>
        {warpFlashVisible && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(224,242,254,0.88) 0%, rgba(56,189,248,0.62) 28%, rgba(79,70,229,0.52) 56%, rgba(5,8,22,0.94) 100%)',
            }}
          />
        )}
      </AnimatePresence>
    </PortalTransitionContext.Provider>
  );
}

export function usePortalTransition() {
  return useContext(PortalTransitionContext);
}
