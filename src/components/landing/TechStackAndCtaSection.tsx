import { ArrowRight, Code2, Cpu, Database, Lock } from 'lucide-react';
import { motion } from 'motion/react';
import { AuthViewMode } from '../../types';

const STACK_GROUPS = [
  {
    title: 'Interactive 3D & Motion UI',
    icon: Code2,
    items: ['React 19 + TypeScript', 'Three.js / React Three Fiber', 'Framer Motion + Tailwind CSS'],
  },
  {
    title: 'Deterministic Engine',
    icon: Cpu,
    items: ['13+ Regex SPO Extractors', 'Forward & Backward Chaining', 'Horn-Clause IF-THEN Rules'],
  },
  {
    title: 'Backend & Document Parsing',
    icon: Database,
    items: ['Node.js + Express', 'Better-SQLite3 Relational SPO', 'PDF-Parse · Mammoth DOCX · OCR'],
  },
  {
    title: 'Workspace & Auth Security',
    icon: Lock,
    items: ['Google OAuth 2.0 Verification', 'Scrypt / Argon2id Key Derivation', 'Per-User Data Isolation'],
  },
];

export function TechStackAndCtaSection({
  onGetStarted,
}: {
  onGetStarted: (mode?: AuthViewMode) => void;
}) {
  return (
    <section id="about" className="py-20 sm:py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* About & Architecture Stack */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-[0.2em] text-cyan-300">
              <span className="h-px w-6 bg-cyan-400" />
              <span>Architecture &amp; Stack</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Built for Deterministic Precision, Zero Black-Box Guesswork
            </h2>
            <p className="text-slate-300/85 text-sm sm:text-base leading-relaxed">
              KnowSphere 3D deliberately avoids opaque probabilistic guessing. Every extracted triple, entity classification, graph connection, and inference proof lives in structured relational tables tied directly to the originating page.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {STACK_GROUPS.map((group, idx) => {
              const Icon = group.icon;
              return (
                <motion.div
                  key={group.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.32, delay: idx * 0.05 }}
                  className="rounded-2xl border border-blue-500/20 bg-[#080f26]/85 glass-panel p-5 hover:border-cyan-400/40 transition-colors"
                >
                  <div className="flex items-center gap-3 mb-3.5">
                    <div className="w-9 h-9 rounded-lg border border-blue-500/30 bg-blue-500/10 flex items-center justify-center text-cyan-300">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="font-display font-semibold text-sm text-white">
                      {group.title}
                    </h3>
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300/90 font-mono">
                    {group.items.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <span className="w-1 h-1 rounded-full bg-cyan-400 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Final Call to Action Card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.4 }}
          className="relative rounded-3xl border border-blue-500/30 bg-gradient-to-br from-[#0a1333]/95 via-[#09102a]/95 to-[#160f38]/95 glass-panel neon-border-glow px-6 py-12 sm:px-12 sm:py-14 overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 w-72 h-72 rounded-full blur-3xl opacity-35"
            style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.6), transparent 70%)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-20 -bottom-24 w-72 h-72 rounded-full blur-3xl opacity-30"
            style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.6), transparent 70%)' }}
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white text-balance">
                Build Your Private 3D Knowledge Workspace
              </h2>
              <p className="text-slate-300/90 text-sm sm:text-base leading-relaxed">
                Sign in with Google or create your account to upload documents, visualize knowledge graphs in 3D, run Horn-clause reasoning, and evaluate answers with complete citation transparency.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5 shrink-0">
              <button
                type="button"
                onClick={() => onGetStarted('login')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white text-sm sm:text-base font-semibold shadow-[0_0_28px_rgba(56,189,248,0.4)] hover:shadow-[0_0_38px_rgba(56,189,248,0.62)] hover:brightness-110 transition-all cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onGetStarted('register')}
                className="px-5 py-3.5 rounded-xl border border-blue-500/35 bg-[#070d24]/85 text-slate-200 text-sm sm:text-base font-medium hover:border-cyan-400/55 hover:text-cyan-200 transition-colors cursor-pointer"
              >
                Create Account
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
