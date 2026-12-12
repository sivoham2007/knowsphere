import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  HelpCircle,
  BookOpen,
  GitCommit,
  AlertTriangle,
  MessageSquareMore,
  Copy,
  Trash2,
  Loader2,
  History,
} from 'lucide-react';
import { motion } from 'motion/react';
import { api } from '../../lib/api';
import { DocumentItem, QuestionAnswerResponse, QuestionHistoryItem } from '../../types';
import { PageHeader } from '../ui/PageHeader';
import { GlassCard } from '../ui/GlassCard';
import { useToast } from '../ui/ToastProvider';

interface ChatTurn {
  id: string;
  question: string;
  response: QuestionAnswerResponse;
}

const SAMPLE_QUESTIONS = [
  'Who works at Microsoft?',
  'Where is Microsoft?',
  'Is John Carter an employee_of Microsoft?',
  'Where does John Carter work?',
  'What is the relationship between John Carter and USA?',
  'Compare John Carter and Elena Vance',
  'List all organizations',
  'How many facts are present?',
];

export function AskDocumentModule({ initialDocumentId }: { initialDocumentId?: number | null }) {
  const { pushToast } = useToast();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<number>(initialDocumentId || 0);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [patterns, setPatterns] = useState<string[]>([]);
  const [recentHistory, setRecentHistory] = useState<QuestionHistoryItem[]>([]);
  const [sideTab, setSideTab] = useState<'patterns' | 'history'>('patterns');
  const [showSidebar, setShowSidebar] = useState(true);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([api.getDocuments(), api.getQuestionPatterns(), api.getQuestionHistory()]).then(
      ([docRes, patRes, histRes]) => {
        setDocuments(docRes.documents);
        setPatterns(patRes.patterns);
        setRecentHistory(histRes.history);
        if (initialDocumentId && docRes.documents.some((d) => d.id === initialDocumentId)) {
          setSelectedDocId(initialDocumentId);
        } else if (docRes.documents.length > 0) {
          setSelectedDocId((prev) => prev || docRes.documents[0].id);
        }
      }
    );
  }, [initialDocumentId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, loading]);

  const submitQuestion = async (qText: string) => {
    if (!qText.trim() || !selectedDocId) return;
    setError(null);
    setLoading(true);
    try {
      const response = await api.askQuestion(qText.trim(), selectedDocId);
      setTurns((prev) => [
        ...prev,
        { id: `${Date.now()}-${prev.length}`, question: qText.trim(), response },
      ]);
      setQuestion('');
      api.getQuestionHistory().then((h) => setRecentHistory(h.history)).catch(() => {});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to process question.';
      setError(msg);
      pushToast({ title: 'Query failed', description: msg, variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitQuestion(question);
  };

  const handleCopyAnswer = (text: string) => {
    navigator.clipboard?.writeText(text);
    pushToast({ title: 'Answer copied to clipboard', variant: 'info' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={MessageSquareMore}
        iconGradient="from-indigo-500 via-blue-500 to-cyan-400"
        title="Ask Your"
        accent="Document"
        subtitle="Query documents with deterministic template matching, supporting triples, and page citations."
        actions={
          <>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(Number(e.target.value))}
              aria-label="Target document"
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename} ({d.fact_count || 0} facts)
                </option>
              ))}
            </select>

            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => setTurns([])}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-rose-400/50 hover:text-rose-400 inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Chat</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSidebar((v) => !v)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-400/50 whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5 text-cyan-400" />
              <span>{showSidebar ? 'Hide Reference' : 'Show Reference'}</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main QA Conversation Glass Panel */}
        <GlassCard className={`${showSidebar ? 'lg:col-span-8' : 'lg:col-span-12'} flex flex-col overflow-hidden`}>
          <div ref={scrollRef} className="p-5 sm:p-6 space-y-5 min-h-[460px] max-h-[620px] overflow-y-auto">
            {turns.length === 0 ? (
              <div className="py-12 text-center space-y-5">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-blue-500/20 to-violet-600/25 border border-cyan-400/35 flex items-center justify-center text-cyan-400 shadow-[0_0_28px_rgba(56,189,248,0.2)]">
                  <BookOpen className="w-8 h-8" />
                </div>
                <div className="space-y-1.5">
                  <div className="text-base font-semibold text-slate-900 dark:text-white">
                    Deterministic Question Answering Interface
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                    Submit a structured question matching one of the supported templates. Every answer displays exact
                    supporting triples, source page references, and reasoning steps.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {SAMPLE_QUESTIONS.slice(0, 5).map((sq) => (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => submitQuestion(sq)}
                      className="px-3.5 py-1.5 rounded-full border border-slate-300 dark:border-blue-500/30 bg-slate-50 dark:bg-[#0e183b]/80 hover:border-cyan-400/60 hover:text-cyan-400 text-xs text-slate-700 dark:text-slate-200 transition-all"
                    >
                      {sq}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              turns.map((turn) => (
                <motion.div
                  key={turn.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3 pb-5 border-b border-slate-200 dark:border-blue-500/15 last:border-b-0"
                >
                  {/* User Query Bubble */}
                  <div className="flex justify-end">
                    <div className="px-4 py-2.5 rounded-2xl rounded-tr-sm bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm max-w-xl shadow-[0_0_18px_rgba(79,70,229,0.35)]">
                      {turn.question}
                    </div>
                  </div>

                  {/* Deterministic Answer Card */}
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-blue-500/25 bg-slate-50 dark:bg-[#0e183b]/75 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        Template:{' '}
                        <strong className="text-slate-800 dark:text-cyan-300">{turn.response.matchedPattern}</strong>
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono tabular-nums text-emerald-500 dark:text-emerald-400">
                          Evidence Coverage: {Math.round(turn.response.confidence * 100)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyAnswer(turn.response.answer)}
                          title="Copy answer"
                          className="p-1 rounded-lg hover:bg-blue-500/15 text-slate-400 hover:text-cyan-300 transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {!turn.response.supported && (
                      <div className="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-300">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>Unsupported syntax pattern — rephrase using a deterministic template.</span>
                      </div>
                    )}

                    <div className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                      {turn.response.answer}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200 dark:border-blue-500/15 text-xs">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Source Document</div>
                        <div className="font-medium text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                          {turn.response.sourceDocument}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Page Reference</div>
                        <div className="font-mono tabular-nums text-slate-800 dark:text-slate-100 mt-0.5">
                          {turn.response.pageNumbers.length > 0
                            ? turn.response.pageNumbers.map((p) => `Page ${p}`).join(', ')
                            : 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Search Method</div>
                        <div className="font-medium text-cyan-600 dark:text-cyan-400 mt-0.5">
                          {turn.response.searchMethod}
                        </div>
                      </div>
                    </div>

                    {turn.response.supportingFacts.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Supporting Facts ({turn.response.supportingFacts.length})
                        </div>
                        <div className="space-y-1.5">
                          {turn.response.supportingFacts.map((sf) => (
                            <div
                              key={sf.id}
                              className="px-3 py-2 rounded-xl bg-white dark:bg-[#070c20] border border-slate-200 dark:border-blue-500/20 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2"
                            >
                              <span className="text-slate-800 dark:text-slate-200">
                                [{sf.id}] {sf.subject}{' '}
                                <span className="text-cyan-600 dark:text-cyan-400">{sf.predicate}</span> {sf.object}
                              </span>
                              <span className="text-slate-500 tabular-nums">
                                p.{sf.pageNumber} · {sf.isInferred ? 'Inferred' : 'Extracted'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <GitCommit className="w-3.5 h-3.5 text-violet-400" />
                        <span>Reasoning Steps</span>
                      </div>
                      <ol className="space-y-1 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        {turn.response.reasoningSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                      <div className="text-[11px] text-slate-500 pt-1">
                        Coverage Metric: {turn.response.confidenceExplanation}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            )}

            {loading && (
              <div className="flex items-center gap-2.5 text-xs text-cyan-400 p-3 rounded-xl border border-blue-500/20 bg-blue-500/5">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Traversing SPO Knowledge Graph and inference rules...</span>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-5 mb-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
              {error}
            </div>
          )}

          {/* Question Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-4 border-t border-slate-200 dark:border-blue-500/15 bg-slate-50 dark:bg-[#070c20] flex items-center gap-3"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask using a supported template (e.g., Who works at Microsoft?)..."
              className="flex-1 px-4 py-2.5 rounded-full border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={loading || !question.trim() || !selectedDocId}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:to-violet-500 disabled:opacity-45 text-white text-sm font-medium flex items-center gap-2 shadow-[0_0_18px_rgba(56,189,248,0.35)] whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>{loading ? 'Searching...' : 'Ask'}</span>
            </button>
          </form>
        </GlassCard>

        {/* Supported Templates & Recent Queries Panel */}
        {showSidebar && (
          <GlassCard className="lg:col-span-4 p-5 space-y-4">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0e183b] border border-slate-200 dark:border-blue-500/20">
              <button
                type="button"
                onClick={() => setSideTab('patterns')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-medium transition-all ${
                  sideTab === 'patterns'
                    ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Templates
              </button>
              <button
                type="button"
                onClick={() => setSideTab('history')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-medium transition-all inline-flex items-center justify-center gap-1.5 ${
                  sideTab === 'history'
                    ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Recent ({recentHistory.length})</span>
              </button>
            </div>

            {sideTab === 'patterns' ? (
              <>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Supported Question Templates</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Deterministic pattern matching using explicit regex rules and manual synonyms.
                  </p>
                </div>

                <ul className="space-y-1.5 text-xs font-mono text-slate-700 dark:text-slate-200 max-h-60 overflow-y-auto pr-1">
                  {patterns.map((p) => (
                    <li
                      key={p}
                      className="py-2 px-3 rounded-xl bg-slate-50 dark:bg-[#0e183b]/75 border border-slate-200 dark:border-blue-500/20"
                    >
                      {p}
                    </li>
                  ))}
                </ul>

                <div className="pt-2 border-t border-slate-200 dark:border-blue-500/15 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">One-Click Test Queries</div>
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_QUESTIONS.map((sq) => (
                      <button
                        key={sq}
                        type="button"
                        onClick={() => submitQuestion(sq)}
                        className="text-left px-3 py-1 rounded-full border border-slate-300 dark:border-blue-500/25 bg-slate-50 dark:bg-[#0e183b] hover:border-cyan-400/60 hover:text-cyan-400 text-[11px] text-slate-700 dark:text-slate-300 transition-colors"
                      >
                        {sq}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
                {recentHistory.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">No logged questions yet.</div>
                ) : (
                  recentHistory.slice(0, 12).map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => submitQuestion(h.question_text)}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-blue-500/20 bg-slate-50 dark:bg-[#0e183b]/70 hover:border-cyan-400/50 transition-colors space-y-1"
                    >
                      <div className="text-xs font-medium text-slate-900 dark:text-white line-clamp-2">
                        {h.question_text}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                        <span className="truncate">{h.filename}</span>
                        <span className="font-mono tabular-nums text-cyan-400">
                          {Math.round((h.confidence || 0) * 100)}%
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </GlassCard>
        )}
      </div>
    </div>
  );
}
