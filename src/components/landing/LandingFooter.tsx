import { Globe } from 'lucide-react';
import { AuthViewMode } from '../../types';

export function LandingFooter({
  onGetStarted,
}: {
  onGetStarted: (mode?: AuthViewMode) => void;
}) {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <footer className="border-t border-blue-500/15 bg-[#040713]/95 py-12 relative z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-blue-500/15">
          {/* Brand Column */}
          <div className="md:col-span-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 p-[1.5px]">
                <div className="w-full h-full rounded-full bg-[#070d26] flex items-center justify-center">
                  <Globe className="w-4 h-4 text-cyan-300" />
                </div>
              </div>
              <span className="font-display font-bold text-base text-white">KnowSphere 3D</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 max-w-sm leading-relaxed">
              Intelligent Document Knowledge &amp; Question Answering System built on deterministic SPO triple extraction, 3D graph visualization, and Horn-clause inference.
            </p>
          </div>

          {/* Navigation Column */}
          <div className="md:col-span-3 space-y-2.5">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-300">
              Platform
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('features')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Features
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('how-it-works')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('demo')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  3D Knowledge Graph
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('about')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Architecture
                </button>
              </li>
            </ul>
          </div>

          {/* Workspace Column */}
          <div className="md:col-span-3 space-y-2.5">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-300">
              Workspace
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onGetStarted('login')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Sign In
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onGetStarted('register')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Create Account
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onGetStarted('forgot-password')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Reset Password
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>KnowSphere 3D – Document Intelligence</span>
          <span className="font-mono">Deterministic SPO Knowledge Graph &amp; Reasoning Engine</span>
        </div>
      </div>
    </footer>
  );
}
