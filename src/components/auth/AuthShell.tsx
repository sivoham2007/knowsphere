import React from 'react';
import { Globe, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { usePortalTransition } from '../../context/PortalTransitionContext';
import { MultiversePortal3D } from '../three/MultiversePortal3D';

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { portalPhase } = usePortalTransition();
  const isActivating = portalPhase === 'activating';
  const isEntering = portalPhase === 'entering';

  return (
    <div className="min-h-screen bg-[#030614] text-slate-100 relative overflow-hidden flex flex-col justify-center items-center px-4 py-10">
      {/* Live 3D Cosmic Multiverse Portal Canvas */}
      <MultiversePortal3D portalPhase={portalPhase} />

      {/* Measured radial contrast scrim preserving card legibility over active 3D graphics */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(3, 6, 20, 0.72) 0%, rgba(3, 6, 20, 0.42) 38%, rgba(3, 6, 20, 0.14) 70%, transparent 100%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.985 }}
        animate={
          isEntering
            ? { opacity: 0, scale: 1.07, y: -6 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={{ duration: isEntering ? 0.48 : 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[460px]"
      >
        {/* Radiant KnowSphere 3D Emblem Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative flex items-center justify-center">
            <div
              aria-hidden="true"
              className={`absolute -inset-2 rounded-full border transition-all duration-300 ${
                isActivating
                  ? 'border-cyan-300/60 scale-110 shadow-[0_0_32px_rgba(56,189,248,0.6)]'
                  : 'border-cyan-400/25 scale-100'
              }`}
            />
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 p-[2px] shadow-[0_0_34px_rgba(56,189,248,0.52)]">
              <div className="w-full h-full rounded-full bg-[#060c24] flex items-center justify-center">
                <Globe className="w-6 h-6 text-cyan-300 drop-shadow-[0_0_8px_rgba(56,189,248,0.75)]" />
              </div>
            </div>
          </div>

          <div className="mt-3.5 font-display font-bold text-xl tracking-tight text-white drop-shadow-[0_2px_10px_rgba(56,189,248,0.35)]">
            KnowSphere 3D
          </div>
          <div className="text-xs text-slate-300/90 mt-0.5">
            Intelligent Document Knowledge &amp; Question Answering
          </div>
        </div>

        {/* High-Contrast Translucent Space-Obsidian Card (No backdrop-blur over WebGL) */}
        <div
          className={`relative rounded-2xl border bg-[#060b20]/88 p-6 sm:p-8 transition-all duration-300 ${
            isActivating
              ? 'border-cyan-400/55 shadow-[0_0_64px_rgba(56,189,248,0.34),0_20px_50px_rgba(2,6,23,0.8)]'
              : 'border-cyan-400/25 shadow-[0_0_48px_rgba(37,99,235,0.22),0_20px_50px_rgba(2,6,23,0.78)]'
          }`}
        >
          {/* Specular cyan-to-violet top rim accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/75 to-transparent"
          />

          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white text-balance">
              {title}
            </h1>
            <p className="text-sm text-slate-300/85 mt-1.5 leading-relaxed">{subtitle}</p>
          </div>

          {children}
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400/90" />
          <span>Deterministic Knowledge Engine · Private Per-User Workspaces</span>
        </div>
      </motion.div>
    </div>
  );
}
