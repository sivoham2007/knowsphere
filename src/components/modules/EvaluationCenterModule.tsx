import { useEffect, useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import { Play, Loader2, CheckCircle2, XCircle, BarChart3, Target, ShieldCheck, Activity, Zap, Award } from 'lucide-react';
import { api } from '../../lib/api';
import { EvaluationRunSummary } from '../../types';
import { PageHeader } from '../ui/PageHeader';
import { GlassCard } from '../ui/GlassCard';
import { AnimatedCounter } from '../ui/AnimatedCounter';
import { Skeleton, TableSkeleton } from '../ui/Skeleton';
import { useToast } from '../ui/ToastProvider';

export function EvaluationCenterModule() {
  const { pushToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<EvaluationRunSummary | null>(null);
  const [resultFilter, setResultFilter] = useState<'all' | 'passed' | 'failed'>('all');
  const [datasetPreview, setDatasetPreview] = useState<
    Array<{
      questionId: string;
      questionText: string;
      expectedAnswer: string;
      expectedAnswerable: boolean;
      targetFilename: string;
    }>
  >([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getEvaluationDataset()
      .then((res) => {
        setDatasetPreview(res.dataset);
        if (res.latestResults.length > 0) {
          const tp = res.latestResults.filter((r) => r.verdict === 'TP').length;
          const fp = res.latestResults.filter((r) => r.verdict === 'FP').length;
          const fn = res.latestResults.filter((r) => r.verdict === 'FN').length;
          const tn = res.latestResults.filter((r) => r.verdict === 'TN').length;
          const total = res.latestResults.length;
          const correctAnswers = tp + tn;
          const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
          const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
          const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
          const unanswered = res.latestResults.filter((r) =>
            r.actual_answer.toLowerCase().includes('could not find sufficient supporting information')
          ).length;

          setSummary({
            runId: res.latestResults[0].run_id,
            timestamp: res.pastRuns[0]?.timestamp || '',
            totalQuestions: total,
            correctAnswers,
            incorrectAnswers: fp + fn,
            unansweredQuestions: unanswered,
            tp,
            fp,
            fn,
            tn,
            accuracy: total > 0 ? correctAnswers / total : 0,
            precision,
            recall,
            f1Score,
            correctAnswerRate: total > 0 ? correctAnswers / total : 0,
            unsupportedAnswerRate: total > 0 ? unanswered / total : 0,
            results: res.latestResults.map((r) => ({
              questionId: r.question_id,
              questionText: r.question_text,
              documentName: '',
              expectedAnswer: r.expected_answer,
              actualAnswer: r.actual_answer,
              verdict: r.verdict,
              isCorrect: r.verdict === 'TP' || r.verdict === 'TN',
              searchMethod: r.search_method,
            })),
          });
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load evaluation data.'))
      .finally(() => setLoading(false));
  }, []);

  const handleRunEvaluation = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await api.runEvaluation();
      setSummary(res);
      pushToast({
        title: 'Evaluation benchmark completed',
        description: `Accuracy: ${(res.accuracy * 100).toFixed(1)}% (${res.correctAnswers}/${res.totalQuestions} passed)`,
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Evaluation run failed.';
      setError(msg);
      pushToast({ title: 'Evaluation failed', description: msg, variant: 'error' });
    } finally {
      setRunning(false);
    }
  };

  const chartData = summary
    ? [
        { metric: 'Accuracy', value: Math.round(summary.accuracy * 1000) / 10, color: '#38bdf8' },
        { metric: 'Precision', value: Math.round(summary.precision * 1000) / 10, color: '#8b5cf6' },
        { metric: 'Recall', value: Math.round(summary.recall * 1000) / 10, color: '#2dd4bf' },
        { metric: 'F1 Score', value: Math.round(summary.f1Score * 1000) / 10, color: '#34d399' },
      ]
    : [];

  const filteredResults = useMemo(() => {
    if (!summary) return [];
    if (resultFilter === 'passed') return summary.results.filter((r) => r.isCorrect);
    if (resultFilter === 'failed') return summary.results.filter((r) => !r.isCorrect);
    return summary.results;
  }, [summary, resultFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={BarChart3}
        iconGradient="from-emerald-400 via-cyan-500 to-blue-600"
        title="Evaluation"
        accent="Center"
        subtitle="Benchmark system accuracy, precision, recall, and F1 score against verified ground-truth queries."
        actions={
          <button
            type="button"
            onClick={handleRunEvaluation}
            disabled={running}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:to-violet-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 shadow-[0_0_24px_rgba(56,189,248,0.4)] whitespace-nowrap shrink-0"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>{running ? 'Running Benchmark...' : 'Run Evaluation'}</span>
          </button>
        }
      />

      {error && (
        <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-400">{error}</div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Skeleton className="lg:col-span-7 h-72" />
            <Skeleton className="lg:col-span-5 h-72" />
          </div>
          <GlassCard>
            <TableSkeleton rows={5} cols={5} />
          </GlassCard>
        </div>
      ) : summary ? (
        <>
          {/* 6 Glowing KPI Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
              {
                label: 'Answer Accuracy',
                num: summary.accuracy * 100,
                sub: `${summary.correctAnswers}/${summary.totalQuestions} correct`,
                icon: Target,
                glow: 'from-sky-500 to-blue-600',
              },
              {
                label: 'Precision',
                num: summary.precision * 100,
                sub: 'TP / (TP + FP)',
                icon: Award,
                glow: 'from-violet-500 to-purple-600',
              },
              {
                label: 'Recall',
                num: summary.recall * 100,
                sub: 'TP / (TP + FN)',
                icon: Activity,
                glow: 'from-cyan-400 to-teal-500',
              },
              {
                label: 'F1 Score',
                num: summary.f1Score * 100,
                sub: '2PR / (P + R)',
                icon: ShieldCheck,
                glow: 'from-emerald-400 to-teal-500',
              },
              {
                label: 'Correct Rate',
                num: summary.correctAnswerRate * 100,
                sub: `${summary.incorrectAnswers} incorrect`,
                icon: CheckCircle2,
                glow: 'from-indigo-500 to-blue-600',
              },
              {
                label: 'Refusal Rate',
                num: summary.unsupportedAnswerRate * 100,
                sub: `${summary.unansweredQuestions} unanswered`,
                icon: Zap,
                glow: 'from-amber-400 to-orange-500',
              },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <GlassCard key={m.label} hoverable className="p-4 flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${m.glow} flex items-center justify-center text-white shrink-0 shadow-md`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-none">
                      <AnimatedCounter value={m.num} decimals={1} suffix="%" />
                    </div>
                    <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-1 truncate">
                      {m.label}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-0.5 truncate">{m.sub}</div>
                  </div>
                </GlassCard>
              );
            })}
          </div>

          {/* Chart + Confusion Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <GlassCard className="lg:col-span-7 p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
                Performance Metrics Breakdown
              </h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#09112b',
                        border: '1px solid rgba(56,189,248,0.35)',
                        borderRadius: '12px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="value" name="Score (%)" radius={[8, 8, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>

            <GlassCard className="lg:col-span-5 p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Confusion Matrix &amp; Test Summary
              </h2>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10">
                  <div className="text-xs text-emerald-500 dark:text-emerald-300 font-medium">True Positive (TP)</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-emerald-500 dark:text-emerald-200 mt-1">
                    {summary.tp}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-rose-400/35 bg-rose-500/10">
                  <div className="text-xs text-rose-500 dark:text-rose-300 font-medium">False Positive (FP)</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-rose-500 dark:text-rose-200 mt-1">
                    {summary.fp}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-amber-400/35 bg-amber-500/10">
                  <div className="text-xs text-amber-500 dark:text-amber-300 font-medium">False Negative (FN)</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-amber-500 dark:text-amber-200 mt-1">
                    {summary.fn}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10">
                  <div className="text-xs text-cyan-500 dark:text-cyan-300 font-medium">True Negative (TN)</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-cyan-500 dark:text-cyan-200 mt-1">
                    {summary.tn}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                TP: Answerable question matched ground truth. TN: Unanswerable question safely refused. FP: Incorrect
                or unsupported response. FN: Missed answerable question.
              </p>
            </GlassCard>
          </div>

          {/* Expected vs Actual Table */}
          <GlassCard className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Expected vs. Actual Evaluation Results ({filteredResults.length}/{summary.totalQuestions})
              </h2>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0e183b] border border-slate-200 dark:border-blue-500/20">
                {(
                  [
                    { id: 'all', label: `All (${summary.totalQuestions})` },
                    { id: 'passed', label: `Passed (${summary.correctAnswers})` },
                    { id: 'failed', label: `Failed (${summary.incorrectAnswers})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setResultFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      resultFilter === tab.id
                        ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-blue-500/15">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-[#0e183b] text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="py-3 px-3 font-medium">ID</th>
                    <th className="py-3 px-3 font-medium">Test Question</th>
                    <th className="py-3 px-3 font-medium">Expected Ground Truth</th>
                    <th className="py-3 px-3 font-medium">Actual System Answer</th>
                    <th className="py-3 px-3 font-medium">Search Method</th>
                    <th className="py-3 px-3 font-medium text-right">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-blue-500/15">
                  {filteredResults.map((row) => (
                    <tr key={row.questionId} className="hover:bg-slate-100/70 dark:hover:bg-blue-500/10">
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-500">{row.questionId}</td>
                      <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">{row.questionText}</td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400">{row.expectedAnswer}</td>
                      <td className="py-3 px-3 text-slate-800 dark:text-slate-200">{row.actualAnswer}</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-cyan-500 dark:text-cyan-400">
                        {row.searchMethod}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          {row.isCorrect ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-rose-400" />
                          )}
                          <span className={row.isCorrect ? 'text-emerald-400' : 'text-rose-400'}>{row.verdict}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredResults.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No questions match this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </>
      ) : (
        <GlassCard className="p-10 text-center space-y-4">
          <div className="text-base font-semibold text-slate-900 dark:text-white">
            {datasetPreview.length} Curated Benchmark Questions Ready
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
            Click <strong>Run Evaluation</strong> to execute every ground-truth question and inspect Accuracy, Precision,
            Recall, and F1 performance metrics.
          </p>
        </GlassCard>
      )}
    </div>
  );
}
