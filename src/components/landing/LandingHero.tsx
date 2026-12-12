import { ArrowRight, Network } from 'lucide-react';
import { motion } from 'motion/react';
import { AuthViewMode } from '../../types';
import { HeroKnowledgeSphere3D } from '../three/HeroKnowledgeSphere3D';

export function LandingHero({
  onGetStarted,
}: {
  onGetStarted: (mode?: AuthViewMode) => void;
}) {
  const handleScrollToDemo = () => {
    const demoEl = document.getElementById('demo');
    if (demoEl) {
      demoEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section id="top" className="relative pt-10 pb-16 sm:pt-14 sm:pb-24 lg:pt-16 lg:pb-28 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left Column: Value Proposition & CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-7 relative z-10"
          >
            <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-[0.2em] text-cyan-300">
              <span className="h-px w-8 bg-gradient-to-r from-cyan-400 to-violet-500" />
              <span>KnowSphere 3D · Deterministic Document Engine</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.55rem] font-bold tracking-tight text-white leading-[1.08] text-balance">
              Turn Your Documents{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                Into Intelligence
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300/90 leading-relaxed max-w-xl">
              Extract verifiable Subject–Predicate–Object facts from PDF, DOCX, and TXT files, explore interconnected
              entities inside an interactive 3D knowledge sphere, and trace deterministic answers backed by exact page
              citations and Horn-clause reasoning.
            </p>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => onGetStarted('login')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white text-sm sm:text-base font-semibold shadow-[0_0_28px_rgba(56,189,248,0.4)] hover:shadow-[0_0_38px_rgba(56,189,248,0.6)] hover:brightness-110 transition-all cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleScrollToDemo}
                className="inline-flex items-center gap-2.5 px-5 py-3.5 rounded-xl border border-blue-500/35 bg-[#091029]/85 text-slate-100 text-sm sm:text-base font-medium hover:border-cyan-400/60 hover:text-cyan-200 transition-all cursor-pointer"
              >
                <Network className="w-4 h-4 text-cyan-400" />
                <span>Explore 3D Graph</span>
              </button>
            </div>

            {/* Clean Typographic Metadata Strip (No Pill Clutter) */}
            <div className="pt-3 border-t border-blue-500/15 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400 font-mono">
              <span className="text-slate-200">PDF · DOCX · TXT + OCR</span>
              <span className="text-slate-600">/</span>
              <span>SPO Triple Extraction</span>
              <span className="text-slate-600">/</span>
              <span>Forward &amp; Backward Chaining</span>
            </div>
          </motion.div>

          {/* Right Column: Interactive 3D Knowledge Sphere */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative"
          >
            <HeroKnowledgeSphere3D />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
