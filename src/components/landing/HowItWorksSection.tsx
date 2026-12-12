import { CloudUpload, Cpu, MessageSquareMore, Network } from 'lucide-react';
import { motion } from 'motion/react';

const WORKFLOW_STEPS = [
  {
    number: '01.',
    title: 'Upload Documents',
    description:
      'Ingest multi-page PDF, DOCX, and TXT files with automatic page segmentation and optional local Tesseract OCR for scanned pages.',
    icon: CloudUpload,
    accent: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
  },
  {
    number: '02.',
    title: 'Extract Knowledge',
    description:
      'Apply deterministic regex patterns, key-value rules, and entity typing to isolate structured Subject–Predicate–Object triples.',
    icon: Cpu,
    accent: 'text-blue-300 border-blue-400/30 bg-blue-500/10',
  },
  {
    number: '03.',
    title: 'Build Knowledge Graph',
    description:
      'Index entities and typed relationships in relational storage and project your knowledge network into a navigable 3D sphere.',
    icon: Network,
    accent: 'text-indigo-300 border-indigo-400/30 bg-indigo-500/10',
  },
  {
    number: '04.',
    title: 'Ask Questions',
    description:
      'Match natural questions against deterministic templates, traverse IF-THEN Horn rules, and review exact source page citations.',
    icon: MessageSquareMore,
    accent: 'text-violet-300 border-violet-400/30 bg-violet-500/10',
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-20 sm:py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-[0.2em] text-cyan-300 mb-3">
            <span className="h-px w-6 bg-cyan-400" />
            <span>How It Works</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
            From Raw Pages to Verifiable Reasoning in Four Steps
          </h2>
          <p className="text-slate-400 mt-3 text-base leading-relaxed">
            Every stage is inspectable, reproducible, and anchored directly to extracted document lines and page numbers.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {WORKFLOW_STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.number}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.35, delay: index * 0.06 }}
                className="group relative rounded-2xl border border-blue-500/20 bg-[#080f26]/85 glass-panel p-6 hover:border-cyan-400/45 transition-all"
              >
                <div className="flex items-center justify-between mb-6">
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center ${step.accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-sm font-semibold text-slate-400 group-hover:text-cyan-300 transition-colors tabular-nums">
                    {step.number}
                  </span>
                </div>

                <h3 className="font-display text-lg font-semibold text-white mb-2.5">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">{step.description}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
