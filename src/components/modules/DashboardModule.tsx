import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowRight,
  BarChart3,
  Box,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CloudUpload,
  Cog,
  FileText,
  Link2,
  MapPin,
  MessageSquare,
  Network,
  Play,
  RefreshCw,
  Star,
  Target,
  TrendingUp,
  Trophy,
  User,
  Zap,
  AlertCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { DashboardStats, GraphNode, ModuleId } from '../../types';
import { api } from '../../lib/api';
import { FloatingDocuments3D } from '../three/FloatingDocuments3D';
import { HeroSentinelVisual } from '../three/HeroSentinelVisual';
import { AnimatedCounter } from '../ui/AnimatedCounter';
import { GlassCard } from '../ui/GlassCard';
import { Skeleton } from '../ui/Skeleton';

const WORKFLOW_STEPS: Array<{ label: string; module: ModuleId }> = [
  { label: 'Extract Information', module: 'upload' },
  { label: 'Build Knowledge Base', module: 'knowledge-base' },
  { label: 'Ask Questions', module: 'ask' },
  { label: 'Get Accurate Answers', module: 'evaluation' },
];

const NODE_POSITIONS = [
  'left-1/2 top-[14%] -translate-x-1/2 -translate-y-1/2',
  'left-[80%] top-[34%] -translate-x-1/2 -translate-y-1/2',
  'left-[74%] top-[76%] -translate-x-1/2 -translate-y-1/2',
  'left-[26%] top-[76%] -translate-x-1/2 -translate-y-1/2',
  'left-[20%] top-[34%] -translate-x-1/2 -translate-y-1/2',
];

const SVG_ENDPOINTS: Array<[number, number]> = [
  [180, 32],
  [290, 74],
  [268, 166],
  [92, 166],
  [70, 74],
];

function getEntityIcon(entityType: string) {
  switch (entityType) {
    case 'Person':
      return User;
    case 'Organization':
      return Building2;
    case 'Location':
      return MapPin;
    case 'Date':
      return Calendar;
    case 'Technology':
      return Cog;
    default:
      return Briefcase;
  }
}

export function DashboardModule({
  onNavigate,
  onSelectDocumentForAsk,
}: {
  onNavigate: (mod: ModuleId) => void;
  onSelectDocumentForAsk?: (docId: number) => void;
}) {
  const [chartView, setChartView] = useState<'growth' | 'eval'>('growth');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [graphNodes, setGraphNodes] = useState<GraphNode[]>([]);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [evalBreakdown, setEvalBreakdown] = useState<{
    accuracy: number;
    precision: number;
    recall: number;
    f1: number;
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, kbRes, evalRes] = await Promise.all([
        api.getDashboardStats(),
        api.getKnowledgeBase(),
        api.getEvaluationDataset(),
      ]);
      setStats(statsRes);

      const sortedNodes = [...kbRes.graph.nodes].sort((a, b) => b.degree - a.degree);
      setGraphNodes(sortedNodes);
      if (sortedNodes.length > 0) {
        setSelectedNode(sortedNodes[0]);
      } else {
        setSelectedNode(null);
      }

      if (evalRes.latestResults.length > 0) {
        const tp = evalRes.latestResults.filter((r) => r.verdict === 'TP').length;
        const fp = evalRes.latestResults.filter((r) => r.verdict === 'FP').length;
        const fn = evalRes.latestResults.filter((r) => r.verdict === 'FN').length;
        const tn = evalRes.latestResults.filter((r) => r.verdict === 'TN').length;
        const total = evalRes.latestResults.length;
        const acc = total > 0 ? ((tp + tn) / total) * 100 : 0;
        const prec = tp + fp > 0 ? (tp / (tp + fp)) * 100 : 0;
        const rec = tp + fn > 0 ? (tp / (tp + fn)) * 100 : 0;
        const f1 = prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0;
        setEvalBreakdown({ accuracy: acc, precision: prec, recall: rec, f1 });
      } else {
        setEvalBreakdown(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const statCards = useMemo(() => {
    const t = stats?.totals;
    return [
      {
        raw: t?.documents ?? 0,
        decimals: 0,
        suffix: '',
        label: 'Documents Uploaded',
        sub: 'Indexed files',
        icon: FileText,
        glow: 'from-sky-500 to-blue-600',
        iconShadow: 'shadow-[0_0_20px_rgba(56,189,248,0.4)]',
      },
      {
        raw: t?.facts ?? 0,
        decimals: 0,
        suffix: '',
        label: 'Facts Extracted',
        sub: 'SPO triples',
        icon: Box,
        glow: 'from-violet-500 to-purple-600',
        iconShadow: 'shadow-[0_0_20px_rgba(139,92,246,0.4)]',
      },
      {
        raw: t?.entities ?? 0,
        decimals: 0,
        suffix: '',
        label: 'Entities Identified',
        sub: 'Typed nodes',
        icon: Network,
        glow: 'from-emerald-400 to-cyan-500',
        iconShadow: 'shadow-[0_0_20px_rgba(45,212,191,0.4)]',
      },
      {
        raw: t?.relationships ?? 0,
        decimals: 0,
        suffix: '',
        label: 'Relationships Found',
        sub: 'Unique predicates',
        icon: Link2,
        glow: 'from-amber-400 to-orange-500',
        iconShadow: 'shadow-[0_0_20px_rgba(251,146,60,0.4)]',
      },
      {
        raw: t?.questions ?? 0,
        decimals: 0,
        suffix: '',
        label: 'Questions Asked',
        sub: 'Logged QA queries',
        icon: MessageSquare,
        glow: 'from-indigo-400 to-violet-600',
        iconShadow: 'shadow-[0_0_20px_rgba(99,102,241,0.4)]',
      },
      {
        raw: t?.accuracy ?? null,
        decimals: 1,
        suffix: '%',
        label: 'Evaluation Accuracy',
        sub: t?.accuracy !== null && t?.accuracy !== undefined ? 'Latest benchmark' : 'Not run yet',
        icon: Target,
        glow: 'from-emerald-400 to-teal-500',
        iconShadow: 'shadow-[0_0_20px_rgba(16,185,129,0.4)]',
      },
    ];
  }, [stats]);

  const recentActivity = useMemo(() => {
    if (!stats) return [];
    const items: Array<{
      key: string;
      title: string;
      meta: string;
      ts: number;
      icon: typeof CloudUpload;
      badgeBg: string;
      onClick: () => void;
    }> = [];

    for (const doc of stats.recentDocuments.slice(0, 3)) {
      items.push({
        key: `doc-${doc.id}`,
        title: `Document "${doc.filename}" indexed`,
        meta: `${doc.fact_count || 0} facts · ${doc.file_type}`,
        ts: new Date(doc.upload_date).getTime() || 0,
        icon: CloudUpload,
        badgeBg: 'from-sky-500 to-blue-600',
        onClick: () => {
          onSelectDocumentForAsk?.(doc.id);
          onNavigate('history');
        },
      });
    }

    for (const q of stats.recentQuestions.slice(0, 3)) {
      items.push({
        key: `q-${q.id}`,
        title: `Query: "${q.question_text}"`,
        meta: `${q.filename} · ${Math.round((q.confidence || 0) * 100)}% coverage`,
        ts: new Date(q.timestamp).getTime() || 0,
        icon: MessageSquare,
        badgeBg: 'from-violet-500 to-purple-600',
        onClick: () => onNavigate('ask'),
      });
    }

    return items.sort((a, b) => b.ts - a.ts).slice(0, 4);
  }, [stats, onNavigate, onSelectDocumentForAsk]);

  const growthData = useMemo(() => {
    if (!stats?.kbGrowth) return [];
    return stats.kbGrowth.map((g) => ({
      name: g.name.length > 14 ? `${g.name.slice(0, 12)}…` : g.name,
      facts: g.facts,
      entities: g.entities,
      questions: g.questions,
    }));
  }, [stats]);

  const hubNode = graphNodes[0] || null;
  const satelliteNodes = graphNodes.slice(1, 6);

  return (
    <div className="space-y-5">
      {/* 1. Futuristic Hero Section */}
      <section className="relative rounded-2xl border border-slate-200 dark:border-blue-500/20 bg-gradient-to-br from-white via-slate-50 to-blue-50 dark:from-[#081029]/95 dark:via-[#070d24]/95 dark:to-[#110c2e]/95 p-5 sm:p-7 overflow-hidden shadow-[0_12px_40px_-14px_rgba(37,99,235,0.22)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[280px] rounded-full bg-gradient-to-r from-cyan-500/15 via-blue-500/15 to-violet-600/20 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Hero Copy & CTA */}
          <div className="lg:col-span-4 space-y-4">
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight text-balance">
                Welcome to
                <span className="block text-3xl sm:text-4xl lg:text-[42px] font-extrabold bg-gradient-to-r from-sky-400 via-blue-500 to-violet-500 bg-clip-text text-transparent mt-0.5">
                  KnowSphere 3D
                </span>
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm pt-1">
                Your Intelligent Document Question Answering System powered by structured knowledge graphs and deterministic inference.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onNavigate('upload')}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:via-blue-400 hover:to-violet-500 text-white text-sm font-semibold shadow-[0_0_28px_rgba(56,189,248,0.42)] hover:shadow-[0_0_34px_rgba(139,92,246,0.62)] transition-all duration-200 whitespace-nowrap"
              >
                <CloudUpload className="w-4 h-4" />
                <span>Upload Document</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>

              <button
                type="button"
                onClick={() => onNavigate('ask')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-full border border-slate-300 dark:border-blue-500/30 bg-white/80 dark:bg-[#0b1536]/80 hover:border-cyan-400/60 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4 text-cyan-400" />
                <span>Ask Document</span>
              </button>
            </div>
          </div>

          {/* Center 3D Floating Documents Illustration */}
          <div className="lg:col-span-5">
            <FloatingDocuments3D heightClass="h-64 sm:h-72" />
          </div>

          {/* Right Workflow Checklist Glass Card */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-slate-200 dark:border-blue-400/25 bg-white/85 dark:bg-[#0b1433]/85 p-5 shadow-[0_0_24px_rgba(56,189,248,0.12)]">
              <div className="space-y-3">
                {WORKFLOW_STEPS.map((step, idx) => (
                  <button
                    key={step.label}
                    type="button"
                    onClick={() => onNavigate(step.module)}
                    className="w-full flex items-center gap-3 group text-left rounded-xl p-1 -m-1 hover:bg-blue-500/10 transition-colors"
                  >
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.45)] shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 group-hover:text-cyan-400 transition-colors">
                      {idx + 1}. {step.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-500 dark:text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="px-3 py-1.5 rounded-lg border border-rose-400/40 hover:bg-rose-500/20 inline-flex items-center gap-1.5 font-medium"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 2. Six Live Glassmorphism Statistics Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {loading && !stats
          ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[88px]" />)
          : statCards.map((card) => {
              const Icon = card.icon;
              return (
                <GlassCard key={card.label} hoverable className="p-4 flex items-center gap-3.5">
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${card.glow} flex items-center justify-center text-white shrink-0 ${card.iconShadow}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="min-w-0">
                    <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-none">
                      <AnimatedCounter
                        value={card.raw}
                        decimals={card.decimals}
                        suffix={card.suffix}
                      />
                    </div>
                    <div className="text-[11px] font-medium text-slate-700 dark:text-slate-200 mt-1.5 leading-tight truncate">
                      {card.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {card.sub}
                    </div>
                  </div>
                </GlassCard>
              );
            })}
      </section>

      {/* 3. Dashboard Analytics Row 1 */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Performance Overview Chart */}
        <GlassCard className="lg:col-span-4 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                Knowledge Growth
              </h2>
            </div>

            <select
              value={chartView}
              onChange={(e) => setChartView(e.target.value as 'growth' | 'eval')}
              aria-label="Select chart metric view"
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-blue-500/25 bg-slate-50 dark:bg-[#0f193c] text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="growth">By Document</option>
              <option value="eval">Evaluation Trend</option>
            </select>
          </div>

          {chartView === 'growth' ? (
            <>
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-slate-300 mb-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-400" />
                  <span>Facts</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-violet-400" />
                  <span>Entities</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>Questions</span>
                </span>
              </div>

              <div className="h-52 w-full">
                {loading && !stats ? (
                  <Skeleton className="h-full w-full" />
                ) : growthData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    Upload documents to visualize knowledge growth.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={growthData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="factArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="entArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="qAreaLive" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#34d399" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#09112b',
                          border: '1px solid rgba(56,189,248,0.35)',
                          borderRadius: '12px',
                          color: '#f8fafc',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="facts"
                        name="Facts"
                        stroke="#38bdf8"
                        strokeWidth={2.5}
                        fill="url(#factArea)"
                        dot={{ r: 3.5, fill: '#7dd3fc', strokeWidth: 0 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="entities"
                        name="Entities"
                        stroke="#8b5cf6"
                        strokeWidth={2.3}
                        fill="url(#entArea)"
                        dot={{ r: 3.5, fill: '#c4b5fd', strokeWidth: 0 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="questions"
                        name="Questions"
                        stroke="#34d399"
                        strokeWidth={2.2}
                        fill="url(#qAreaLive)"
                        dot={{ r: 3, fill: '#6ee7b7', strokeWidth: 0 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </>
          ) : (
            <div className="h-56 w-full">
              {!stats?.evaluationTrend?.length ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-2 text-xs text-slate-500">
                  <span>No benchmark runs recorded yet.</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('evaluation')}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium"
                  >
                    Open Evaluation Center
                  </button>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.evaluationTrend} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="evalTrendArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#34d399" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="run" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#09112b',
                        border: '1px solid rgba(52,211,153,0.4)',
                        borderRadius: '12px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="accuracy"
                      name="Accuracy (%)"
                      stroke="#34d399"
                      strokeWidth={2.5}
                      fill="url(#evalTrendArea)"
                      dot={{ r: 4, fill: '#6ee7b7', strokeWidth: 0 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          )}
        </GlassCard>

        {/* Interactive Knowledge Base Graph Preview Card (Wired to Real Entities) */}
        <GlassCard className="lg:col-span-4 p-5 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <Box className="w-4 h-4 text-violet-400" />
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                Knowledge Base Graph
              </h2>
            </div>
            <span className="text-[11px] font-mono text-cyan-500 dark:text-cyan-400 truncate max-w-[145px]">
              {selectedNode ? `${selectedNode.label} (${selectedNode.entityType})` : 'Empty'}
            </span>
          </div>

          {loading && graphNodes.length === 0 ? (
            <Skeleton className="h-56 w-full" />
          ) : graphNodes.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 text-center px-4">
              No entities indexed yet. Upload a document to populate the Knowledge Graph.
            </div>
          ) : (
            <div className="relative h-56 flex items-center justify-center">
              <svg viewBox="0 0 360 220" className="w-full h-full">
                <defs>
                  <radialGradient id="centerGlowLive" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.65" />
                    <stop offset="60%" stopColor="#3b82f6" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#0a122c" stopOpacity="0" />
                  </radialGradient>
                </defs>

                <ellipse cx="180" cy="112" rx="138" ry="62" fill="none" stroke="rgba(56,189,248,0.22)" strokeWidth="1" />
                <ellipse cx="180" cy="112" rx="95" ry="42" fill="none" stroke="rgba(139,92,246,0.25)" strokeWidth="1" />

                {satelliteNodes.map((_, i) => {
                  const [x, y] = SVG_ENDPOINTS[i];
                  return (
                    <line
                      key={i}
                      x1="180"
                      y1="112"
                      x2={x}
                      y2={y}
                      stroke="rgba(56,189,248,0.52)"
                      strokeWidth="1.4"
                    />
                  );
                })}

                {satelliteNodes.length >= 2 && (
                  <line x1="180" y1="32" x2="290" y2="74" stroke="rgba(139,92,246,0.35)" strokeWidth="1" />
                )}
                {satelliteNodes.length >= 3 && (
                  <line x1="290" y1="74" x2="268" y2="166" stroke="rgba(56,189,248,0.3)" strokeWidth="1" />
                )}
                {satelliteNodes.length >= 5 && (
                  <line x1="92" y1="166" x2="70" y2="74" stroke="rgba(56,189,248,0.3)" strokeWidth="1" />
                )}

                <circle cx="180" cy="112" r="54" fill="url(#centerGlowLive)" />
                <circle cx="180" cy="112" r="28" fill="#0f2859" stroke="#38bdf8" strokeWidth="2" />
              </svg>

              {hubNode && (
                <button
                  type="button"
                  onClick={() => setSelectedNode(hubNode)}
                  className={`absolute left-1/2 top-[51%] -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-white shadow-[0_0_24px_rgba(56,189,248,0.7)] hover:scale-105 transition-transform ${
                    selectedNode?.id === hubNode.id ? 'ring-2 ring-white/70' : ''
                  }`}
                  title={`${hubNode.label} (${hubNode.degree} connections)`}
                >
                  <Network className="w-5 h-5" />
                </button>
              )}

              {satelliteNodes.map((node, idx) => {
                const NIcon = getEntityIcon(node.entityType);
                const active = selectedNode?.id === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNode(node)}
                    className={`absolute ${NODE_POSITIONS[idx]} w-9 h-9 rounded-full border flex items-center justify-center transition-all hover:scale-110 ${
                      active
                        ? 'border-white bg-blue-600 text-white shadow-[0_0_20px_rgba(56,189,248,0.7)] scale-110'
                        : 'border-cyan-400/50 bg-[#0d1c44]/95 hover:bg-blue-600 text-cyan-200 shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                    }`}
                    title={`${node.label} · ${node.entityType}`}
                  >
                    <NIcon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {selectedNode ? `Degree ${selectedNode.degree} · ${selectedNode.documents[0] || ''}` : ''}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('knowledge-base')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-medium shadow-[0_0_16px_rgba(124,58,237,0.45)] transition-all whitespace-nowrap shrink-0"
            >
              <span>Explore 3D</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </GlassCard>

        {/* Live Recent Activity Feed */}
        <GlassCard className="lg:col-span-4 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                Recent Activity
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-blue-500/25 hover:border-cyan-400/50 text-xs text-slate-600 dark:text-slate-300 transition-colors whitespace-nowrap"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2.5 flex-1">
            {loading && !stats ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14" />)
            ) : recentActivity.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-slate-500 text-center">
                No recent uploads or questions yet.
              </div>
            ) : (
              recentActivity.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className="w-full text-left flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0e183b]/75 border border-slate-200/80 dark:border-blue-500/15 hover:border-cyan-400/45 transition-colors"
                  >
                    <div
                      className={`w-9 h-9 rounded-full bg-gradient-to-br ${item.badgeBg} flex items-center justify-center text-white shrink-0 shadow-md`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {item.meta}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </GlassCard>
      </section>

      {/* 4. Dashboard Analytics Row 2 */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Live Evaluation Metrics Card */}
        <GlassCard className="lg:col-span-4 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                Evaluation Metrics
              </h2>
            </div>
            <TrendingUp className="w-4 h-4 text-sky-400" />
          </div>

          {loading && !stats ? (
            <Skeleton className="h-28 w-full" />
          ) : !evalBreakdown ? (
            <div className="flex items-center justify-between gap-4 py-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Run the deterministic benchmark suite to inspect live Accuracy, Precision, Recall, and F1 scores.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('evaluation')}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-xs font-medium whitespace-nowrap shrink-0"
              >
                Run Benchmark
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-5">
              <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="10" />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="10"
                    strokeDasharray={`${Math.round((evalBreakdown.accuracy / 100) * 251)} 251`}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute text-base font-bold text-slate-900 dark:text-white">
                  <AnimatedCounter value={evalBreakdown.accuracy} decimals={1} suffix="%" />
                </span>
              </div>

              <div className="flex-1 space-y-2.5 text-xs">
                {[
                  { label: 'Accuracy', value: evalBreakdown.accuracy, dot: 'bg-emerald-400' },
                  { label: 'Precision', value: evalBreakdown.precision, dot: 'bg-blue-400' },
                  { label: 'Recall', value: evalBreakdown.recall, dot: 'bg-amber-400' },
                  { label: 'F1 Score', value: evalBreakdown.f1, dot: 'bg-violet-400' },
                ].map((m) => (
                  <div key={m.label} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span className={`w-2 h-2 rounded-full ${m.dot}`} />
                      <span>{m.label}</span>
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {m.value.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>

        {/* Quick Actions Card */}
        <GlassCard className="lg:col-span-4 p-5 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">Quick Actions</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 p-3 flex flex-col items-center justify-center gap-2 text-center text-white shadow-[0_0_20px_rgba(79,70,229,0.4)] transition-all hover:-translate-y-0.5"
            >
              <CloudUpload className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-tight">Upload Document</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('ask')}
              className="rounded-xl border border-slate-200 dark:border-blue-500/25 bg-slate-50 dark:bg-[#0f1a42]/80 hover:border-cyan-400/50 p-3 flex flex-col items-center justify-center gap-2 text-center text-slate-700 dark:text-slate-200 transition-all hover:-translate-y-0.5"
            >
              <MessageSquare className="w-5 h-5 text-sky-400" />
              <span className="text-[11px] font-medium leading-tight">Ask a Question</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('knowledge-base')}
              className="rounded-xl border border-slate-200 dark:border-blue-500/25 bg-slate-50 dark:bg-[#0f1a42]/80 hover:border-cyan-400/50 p-3 flex flex-col items-center justify-center gap-2 text-center text-slate-700 dark:text-slate-200 transition-all hover:-translate-y-0.5"
            >
              <Network className="w-5 h-5 text-violet-400" />
              <span className="text-[11px] font-medium leading-tight">Knowledge Base</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('evaluation')}
              className="rounded-xl border border-slate-200 dark:border-blue-500/25 bg-slate-50 dark:bg-[#0f1a42]/80 hover:border-cyan-400/50 p-3 flex flex-col items-center justify-center gap-2 text-center text-slate-700 dark:text-slate-200 transition-all hover:-translate-y-0.5"
            >
              <Play className="w-5 h-5 text-cyan-400" />
              <span className="text-[11px] font-medium leading-tight">Run Evaluation</span>
            </button>
          </div>
        </GlassCard>

        {/* Bottom-Right Spotlight Banner */}
        <GlassCard className="lg:col-span-4 bg-gradient-to-br from-white via-blue-50 to-indigo-50 dark:from-[#091230] dark:via-[#0b1740] dark:to-[#1d1145] p-5 flex items-center justify-between gap-3 overflow-hidden relative">
          <div className="space-y-2 z-10">
            <div className="text-lg sm:text-xl font-bold leading-snug text-slate-900 dark:text-white">
              Your Documents.
              <span className="block text-sky-500 dark:text-cyan-300">Our Intelligence.</span>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">
              Powered by Knowledge · Driven by Logic
            </div>
          </div>

          <HeroSentinelVisual />
        </GlassCard>
      </section>
    </div>
  );
}
