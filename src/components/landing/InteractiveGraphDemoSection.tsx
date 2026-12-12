import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, FileText, Network, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { AuthViewMode, GraphEdge, GraphNode } from '../../types';
import { DEMO_GRAPH_DATASETS, DemoDatasetKey, DemoSampleQuestion } from '../../data/demoKnowledgeGraphs';
import { KnowledgeGraph3D } from '../three/KnowledgeGraph3D';

const ENTITY_LEGEND = [
  { label: 'Person', color: '#38bdf8' },
  { label: 'Organization', color: '#8b5cf6' },
  { label: 'Location', color: '#10b981' },
  { label: 'Technology', color: '#f59e0b' },
  { label: 'Date', color: '#ec4899' },
  { label: 'Metric', color: '#f97316' },
  { label: 'Concept', color: '#6366f1' },
];

export function InteractiveGraphDemoSection({
  onGetStarted,
}: {
  onGetStarted: (mode?: AuthViewMode) => void;
}) {
  const [datasetKey, setDatasetKey] = useState<DemoDatasetKey>('enterprise');
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<DemoSampleQuestion | null>(
    DEMO_GRAPH_DATASETS.enterprise.sampleQuestions[0]
  );

  const dataset = DEMO_GRAPH_DATASETS[datasetKey];

  const handleSwitchDataset = (key: DemoDatasetKey) => {
    setDatasetKey(key);
    setSelectedNode(null);
    setSelectedEdge(null);
    setActiveQuestion(DEMO_GRAPH_DATASETS[key].sampleQuestions[0]);
  };

  const handleSelectNode = (node: GraphNode | null) => {
    setSelectedNode(node);
    setSelectedEdge(null);
    if (node) {
      setActiveQuestion(null);
    }
  };

  const handleSelectEdge = (edge: GraphEdge | null) => {
    setSelectedEdge(edge);
    setSelectedNode(null);
    if (edge) {
      setActiveQuestion(null);
    }
  };

  const handleRunSampleQuestion = (q: DemoSampleQuestion) => {
    setActiveQuestion(q);
    const matchingNode = dataset.nodes.find((n) => n.id === q.focusNodeId) || null;
    setSelectedNode(matchingNode);
    setSelectedEdge(null);
  };

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return dataset.edges.filter(
      (e) => e.source === selectedNode.id || e.target === selectedNode.id
    );
  }, [dataset.edges, selectedNode]);

  const highlightedQuestionEdges = useMemo(() => {
    if (!activeQuestion) return [];
    return dataset.edges.filter((e) => activeQuestion.supportingEdgeIds.includes(e.id));
  }, [activeQuestion, dataset.edges]);

  return (
    <section id="demo" className="py-20 sm:py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header + Dataset Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-[0.2em] text-cyan-300 mb-3">
              <span className="h-px w-6 bg-cyan-400" />
              <span>Interactive 3D Demonstration</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Inspect Real Extracted Knowledge Graphs in 3D
            </h2>
            <p className="text-slate-400 mt-3 text-sm sm:text-base leading-relaxed">
              Switch between starter knowledge graphs, orbit entities in 3D space, click any node or edge to verify provenance, or preview deterministic QA proofs.
            </p>
          </div>

          {/* Dataset Switcher */}
          <div
            role="tablist"
            aria-label="Demo Knowledge Graph Dataset"
            className="inline-flex p-1 rounded-xl border border-blue-500/25 bg-[#080f27]/95 shrink-0 self-start lg:self-auto"
          >
            {(Object.keys(DEMO_GRAPH_DATASETS) as DemoDatasetKey[]).map((key) => {
              const item = DEMO_GRAPH_DATASETS[key];
              const active = datasetKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSwitchDataset(key)}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white shadow-[0_0_18px_rgba(56,189,248,0.38)]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Interactive Stage */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.4 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
        >
          {/* Left: 3D Knowledge Graph Canvas */}
          <div className="lg:col-span-7 rounded-2xl border border-blue-500/25 bg-[#060a15] overflow-hidden neon-border-glow flex flex-col">
            <div className="px-4 py-3 border-b border-blue-500/15 bg-[#080f26]/95 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="font-mono text-xs text-slate-200 truncate">{dataset.filename}</span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 tabular-nums">
                <span>{dataset.stats.entities} entities</span>
                <span className="text-slate-600">·</span>
                <span>{dataset.stats.facts} triples</span>
                <span className="text-slate-600">·</span>
                <span>{dataset.stats.pages} pages</span>
              </div>
            </div>

            <div className="flex-1 min-h-[480px]">
              <KnowledgeGraph3D
                nodes={dataset.nodes}
                edges={dataset.edges}
                selectedNodeId={selectedNode?.id ?? null}
                onSelectNode={handleSelectNode}
                selectedEdgeId={selectedEdge?.id ?? null}
                onSelectEdge={handleSelectEdge}
              />
            </div>

            <div className="px-4 py-2.5 border-t border-blue-500/15 bg-[#080f26]/95 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
              {ENTITY_LEGEND.map((item) => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Live Inspector & Sample Queries */}
          <div className="lg:col-span-5 rounded-2xl border border-blue-500/25 bg-[#080f26]/90 glass-panel p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              {/* Sample Deterministic Questions */}
              <div>
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-300 mb-3">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Deterministic Sample Queries</span>
                </div>
                <div className="space-y-2">
                  {dataset.sampleQuestions.map((q) => {
                    const isActive = activeQuestion?.id === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleRunSampleQuestion(q)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-[13px] transition-all cursor-pointer ${
                          isActive
                            ? 'border-cyan-400/60 bg-blue-600/20 text-white shadow-[0_0_16px_rgba(56,189,248,0.18)]'
                            : 'border-blue-500/20 bg-[#0b1330]/75 text-slate-300 hover:border-cyan-400/35 hover:text-white'
                        }`}
                      >
                        {q.question}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inspector Output */}
              <div className="rounded-xl border border-blue-500/20 bg-[#060b1d]/90 p-4 space-y-3">
                {activeQuestion ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-cyan-300">
                        {activeQuestion.matchedPattern}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-400 tabular-nums">
                        {activeQuestion.confidence}% match
                      </span>
                    </div>
                    <p className="text-sm text-white font-medium leading-relaxed">
                      {activeQuestion.answer}
                    </p>
                    <div className="space-y-1.5 pt-2 border-t border-blue-500/15">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        Supporting SPO Triples
                      </div>
                      {highlightedQuestionEdges.map((edge) => (
                        <div
                          key={edge.id}
                          className="text-xs font-mono text-slate-300 bg-[#0b1433]/80 rounded-lg px-2.5 py-1.5 border border-blue-500/15"
                        >
                          <span className="text-white">{edge.source}</span>{' '}
                          <span className="text-cyan-300">—[{edge.predicate}]→</span>{' '}
                          <span className="text-violet-300">{edge.target}</span>{' '}
                          <span className="text-slate-500">(p.{edge.pageNumber})</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : selectedEdge ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono text-cyan-300 uppercase">
                        Selected Predicate Edge
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        Page {selectedEdge.pageNumber}
                      </span>
                    </div>
                    <div className="text-sm font-mono text-white bg-[#0b1433] rounded-lg p-3 border border-blue-500/20">
                      {selectedEdge.source}{' '}
                      <span className="text-cyan-300">—[{selectedEdge.predicate}]→</span>{' '}
                      {selectedEdge.target}
                    </div>
                    <div className="text-xs text-slate-400 flex items-center justify-between">
                      <span>Extractor:</span>
                      <span className="font-mono text-slate-200">{selectedEdge.extractionMethod}</span>
                    </div>
                  </>
                ) : selectedNode ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-display font-semibold text-base text-white">
                          {selectedNode.label}
                        </div>
                        <div className="text-xs text-slate-400 font-mono">
                          {selectedNode.entityType} · {selectedNode.degree} connections
                        </div>
                      </div>
                      <Network className="w-4 h-4 text-cyan-400" />
                    </div>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1 pt-2 border-t border-blue-500/15">
                      {connectedEdges.map((edge) => (
                        <button
                          key={edge.id}
                          type="button"
                          onClick={() => handleSelectEdge(edge)}
                          className="w-full text-left text-xs font-mono text-slate-300 hover:text-cyan-200 bg-[#0b1433]/75 hover:bg-blue-500/15 rounded-lg px-2.5 py-1.5 border border-blue-500/15 transition-colors cursor-pointer"
                        >
                          {edge.source} —[{edge.predicate}]→ {edge.target}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-400 space-y-2 py-2">
                    <div className="flex items-center gap-2 text-slate-200 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                      <span>{dataset.label} Loaded</span>
                    </div>
                    <p className="leading-relaxed">{dataset.tagline}</p>
                    <p className="text-slate-500">
                      Click any node or edge inside the 3D viewport, or run one of the sample queries above.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-blue-500/15 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-400">
                Ready to build a 3D graph from your own documents?
              </span>
              <button
                type="button"
                onClick={() => onGetStarted('login')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
