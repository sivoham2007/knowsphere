import {
  BarChart3,
  BrainCircuit,
  FileSearch,
  GitBranch,
  MessageSquareQuote,
  Orbit,
} from 'lucide-react';
import { motion } from 'motion/react';

const CAPABILITY_CARDS = [
  {
    title: 'Multi-Format Ingestion & Local OCR',
    description:
      'Upload PDF, DOCX, and TXT files with deterministic page extraction. Automatically falls back to local Tesseract OCR when scanned pages lack selectable text.',
    meta: 'PDF · DOCX · TXT · Tesseract OCR',
    icon: FileSearch,
    gradient: 'from-cyan-500/18 via-blue-500/10 to-transparent',
    iconColor: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
  },
  {
    title: 'Deterministic SPO Triple Extraction',
    description:
      'Isolate verifiable Subject–Predicate–Object facts using syntactic pattern rules, key-value extraction, and typed classification for People, Organizations, Locations, and Dates.',
    meta: '13+ Pattern Extractors · Entity Typing',
    icon: GitBranch,
    gradient: 'from-blue-500/18 via-indigo-500/10 to-transparent',
    iconColor: 'text-blue-300 border-blue-400/30 bg-blue-500/10',
  },
  {
    title: 'Interactive 3D Knowledge Graph',
    description:
      'Explore entities and relationships in an orbital Three.js sphere. Filter by predicate, inspect connected neighborhoods, and click nodes or edges for page provenance.',
    meta: 'Three.js · Spherical Layout · Live Filtering',
    icon: Orbit,
    gradient: 'from-indigo-500/18 via-violet-500/10 to-transparent',
    iconColor: 'text-indigo-300 border-indigo-400/30 bg-indigo-500/10',
  },
  {
    title: 'Citation-Backed Question Answering',
    description:
      'Submit natural questions matched to deterministic query patterns. Every answer includes confidence scores, reasoning traces, and exact supporting page citations.',
    meta: 'Zero Hallucination · Proof Trace',
    icon: MessageSquareQuote,
    gradient: 'from-sky-500/18 via-blue-500/10 to-transparent',
    iconColor: 'text-sky-300 border-sky-400/30 bg-sky-500/10',
  },
  {
    title: 'Forward & Backward Chaining Engine',
    description:
      'Execute customizable IF-THEN Horn-clause rules to derive transitive relationships or trace goal-driven backward proof trees step by step across documents.',
    meta: 'Horn-Clause Rules · Proof Trees',
    icon: BrainCircuit,
    gradient: 'from-violet-500/18 via-purple-500/10 to-transparent',
    iconColor: 'text-violet-300 border-violet-400/30 bg-violet-500/10',
  },
  {
    title: 'Quantitative Evaluation Center',
    description:
      'Measure system performance across curated benchmark suites with automated Accuracy, Precision, Recall, F1 scores, and TP/FP/FN/TN verdict audits.',
    meta: 'Accuracy · Precision · Recall · F1',
    icon: BarChart3,
    gradient: 'from-purple-500/18 via-cyan-500/10 to-transparent',
    iconColor: 'text-purple-300 border-purple-400/30 bg-purple-500/10',
  },
];

export function FeaturesBentoSection() {
  return (
    <section id="features" className="py-20 sm:py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-[0.2em] text-cyan-300 mb-3">
              <span className="h-px w-6 bg-cyan-400" />
              <span>Core Capabilities</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Engineered for Transparent Document Intelligence
            </h2>
          </div>
          <p className="text-slate-400 text-sm sm:text-base max-w-md leading-relaxed">
            Six integrated workspace modules unified around deterministic extraction, relational indexing, and private per-user knowledge bases.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CAPABILITY_CARDS.map((card, index) => {
            const Icon = card.icon;
            return (
              <motion.article
                key={card.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: index * 0.05 }}
                className="group relative rounded-2xl border border-blue-500/20 bg-[#080f26]/88 glass-panel p-6 flex flex-col justify-between overflow-hidden hover:border-cyan-400/45 transition-all"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${card.gradient} opacity-45 group-hover:opacity-80 transition-opacity`}
                />

                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-5">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center ${card.iconColor}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>

                  <h3 className="font-display text-lg font-semibold text-white mb-2.5 group-hover:text-cyan-200 transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-sm text-slate-300/85 leading-relaxed">{card.description}</p>
                </div>

                <div className="relative z-10 mt-6 pt-4 border-t border-blue-500/15 text-[11px] font-mono text-slate-400">
                  {card.meta}
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
