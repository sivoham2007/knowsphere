import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, GitBranch, Play, Plus, Trash2, CheckCircle2, XCircle, BrainCircuit, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { api } from '../../lib/api';
import { BackwardProofNode, DocumentItem, ForwardChainResponse, RuleItem } from '../../types';
import { PageHeader } from '../ui/PageHeader';
import { GlassCard } from '../ui/GlassCard';
import { Skeleton } from '../ui/Skeleton';
import { useToast } from '../ui/ToastProvider';

function ProofTreeView({ node, depth = 0 }: { node: BackwardProofNode; depth?: number }) {
  return (
    <div className={depth > 0 ? 'ml-5 pl-3 border-l border-blue-500/30 mt-2' : 'mt-2'}>
      <div
        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
          node.satisfied
            ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'
            : 'border-rose-400/35 bg-rose-500/10 text-rose-700 dark:text-rose-200'
        }`}
      >
        <div className="flex items-center gap-2 font-mono">
          {node.satisfied ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{node.goal}</span>
        </div>
        <span className="text-[11px] font-mono shrink-0">
          {node.source === 'direct_fact'
            ? `Direct Fact #${node.factId} (p.${node.pageNumber || 1})`
            : node.source === 'rule_inference'
              ? `Rule: ${node.ruleName}`
              : 'Unproven'}
        </span>
      </div>
      {node.children.map((child, idx) => (
        <ProofTreeView key={idx} node={child} depth={depth + 1} />
      ))}
    </div>
  );
}

export function ReasoningEngineModule() {
  const { pushToast } = useToast();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [rules, setRules] = useState<RuleItem[]>([]);
  const [forwardResult, setForwardResult] = useState<ForwardChainResponse | null>(null);
  const [backwardProof, setBackwardProof] = useState<BackwardProofNode | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningForward, setRunningForward] = useState(false);

  const [goalSubject, setGoalSubject] = useState('John Carter');
  const [goalPredicate, setGoalPredicate] = useState('works_in_region');
  const [goalObject, setGoalObject] = useState('USA');

  const [newRuleName, setNewRuleName] = useState('');
  const [newAnt1, setNewAnt1] = useState('');
  const [newAnt2, setNewAnt2] = useState('');
  const [newCons, setNewCons] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const [docRes, ruleRes, fcRes] = await Promise.all([
        api.getDocuments(),
        api.getRules(),
        api.runForwardChain(null, 5),
      ]);
      setDocuments(docRes.documents);
      setRules(ruleRes.rules);
      setForwardResult(fcRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize reasoning engine.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleRunForward = async () => {
    setRunningForward(true);
    try {
      const res = await api.runForwardChain(selectedDocId, 5);
      setForwardResult(res);
      pushToast({
        title: 'Forward chaining complete',
        description: `${res.inferredFacts.length} inferred facts derived across ${res.appliedRules.length} active rules.`,
        variant: 'success',
      });
    } finally {
      setRunningForward(false);
    }
  };

  const handleRunBackward = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.runBackwardChain({
        documentId: selectedDocId,
        subject: goalSubject,
        predicate: goalPredicate,
        object: goalObject,
      });
      setBackwardProof(res.proofTree);
      pushToast({
        title: res.proofTree.satisfied ? 'Goal proven' : 'Goal unproven',
        description: res.proofTree.goal,
        variant: res.proofTree.satisfied ? 'success' : 'info',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Backward chaining failed.';
      setError(msg);
      pushToast({ title: 'Proof failed', description: msg, variant: 'error' });
    }
  };

  const handleToggleRule = async (rule: RuleItem) => {
    await api.toggleRule(rule.id, rule.enabled !== 1);
    const [ruleRes, fcRes] = await Promise.all([api.getRules(), api.runForwardChain(selectedDocId, 5)]);
    setRules(ruleRes.rules);
    setForwardResult(fcRes);
    pushToast({
      title: `Rule "${rule.rule_name}" ${rule.enabled !== 1 ? 'enabled' : 'disabled'}`,
      variant: 'info',
    });
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.addRule({
        ruleName: newRuleName,
        antecedentPredicate: newAnt1,
        antecedent2Predicate: newAnt2 || undefined,
        consequentPredicate: newCons,
      });
      const addedName = newRuleName;
      setNewRuleName('');
      setNewAnt1('');
      setNewAnt2('');
      setNewCons('');
      const [ruleRes, fcRes] = await Promise.all([api.getRules(), api.runForwardChain(selectedDocId, 5)]);
      setRules(ruleRes.rules);
      setForwardResult(fcRes);
      pushToast({ title: 'Inference rule added', description: addedName, variant: 'success' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not add rule.';
      setError(msg);
      pushToast({ title: 'Rule creation failed', description: msg, variant: 'error' });
    }
  };

  const handleDeleteRule = async (id: number) => {
    await api.deleteRule(id);
    const [ruleRes, fcRes] = await Promise.all([api.getRules(), api.runForwardChain(selectedDocId, 5)]);
    setRules(ruleRes.rules);
    setForwardResult(fcRes);
    pushToast({ title: 'Rule deleted', variant: 'info' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={BrainCircuit}
        iconGradient="from-violet-500 via-indigo-500 to-blue-600"
        title="Symbolic Reasoning"
        accent="Engine"
        subtitle="Forward chaining, backward chaining, Horn-clause IF–THEN rules, and traceable multi-step inference."
        actions={
          <>
            <select
              value={selectedDocId ?? ''}
              onChange={(e) => setSelectedDocId(e.target.value ? Number(e.target.value) : null)}
              aria-label="Scope document"
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <option value="">Entire Knowledge Base</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRunForward}
              disabled={runningForward}
              className="px-4 py-2 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:to-violet-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_0_20px_rgba(56,189,248,0.35)] whitespace-nowrap shrink-0"
            >
              {runningForward ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>Run Forward Chaining</span>
            </button>
          </>
        }
      />

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">{error}</div>
      )}

      {/* Visual Reasoning Flow Diagram */}
      {loading && !forwardResult ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        forwardResult && (
          <GlassCard className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Forward Chaining Inference Flow
                </h2>
                <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    <span>Extracted Fact</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>Inferred Fact</span>
                  </span>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-cyan-500 dark:text-cyan-400">
                {forwardResult.initialFacts.length} Initial → {forwardResult.appliedRules.length} Rules Fired →{' '}
                {forwardResult.inferredFacts.length} Inferred Facts
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Stage 1: Initial Extracted Facts */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-blue-500/20 bg-slate-50 dark:bg-[#0e183b]/70 space-y-2.5"
              >
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                  <span>1. Initial Extracted</span>
                  <span className="font-mono tabular-nums text-sky-400">{forwardResult.initialFacts.length}</span>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {forwardResult.initialFacts.slice(0, 20).map((f) => (
                    <div
                      key={f.id}
                      className="p-2 rounded-lg bg-white dark:bg-[#070c20] border border-slate-200 dark:border-blue-500/15 text-[11px] font-mono text-slate-700 dark:text-slate-300"
                    >
                      [F-{f.id}] {f.subject} <span className="text-cyan-400">{f.predicate}</span> {f.object}
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Stage 2: Applied IF-THEN Rules */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-violet-500/25 bg-slate-50 dark:bg-[#0e183b]/70 space-y-2.5"
              >
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                  <span>2. Applied Rules</span>
                  <span className="font-mono tabular-nums text-violet-400">{forwardResult.appliedRules.length}</span>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {forwardResult.appliedRules.map((r) => (
                    <div
                      key={r.id}
                      className="p-2 rounded-lg bg-white dark:bg-[#070c20] border border-violet-500/30 text-[11px] space-y-0.5"
                    >
                      <div className="font-semibold text-violet-500 dark:text-violet-300">{r.rule_name}</div>
                      <div className="font-mono text-slate-500">{r.condition}</div>
                      <div className="font-mono text-emerald-500 dark:text-emerald-400">{r.conclusion}</div>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Stage 3: Intermediate Derivations */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-cyan-500/25 bg-slate-50 dark:bg-[#0e183b]/70 space-y-2.5"
              >
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                  <span>3. Intermediate Steps</span>
                  <span className="font-mono tabular-nums text-cyan-400">{forwardResult.intermediateSteps.length}</span>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {forwardResult.intermediateSteps.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="p-2 rounded-lg bg-white dark:bg-[#070c20] border border-slate-200 dark:border-blue-500/15 text-[11px] font-mono space-y-1"
                    >
                      <div className="text-slate-400">
                        Step {step.stepNumber} · Depth {step.depth} ({step.ruleName})
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">{step.matchedPremises.join(' & ')}</div>
                      <div className="text-emerald-500 dark:text-emerald-400 flex items-center gap-1">
                        <ArrowRight className="w-3 h-3 shrink-0" />
                        <span>{step.derivedFact}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Stage 4: Final Inferred Facts */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="p-3.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 space-y-2.5"
              >
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
                  <span>4. Inferred Facts</span>
                  <span className="font-mono tabular-nums">{forwardResult.inferredFacts.length}</span>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {forwardResult.inferredFacts.map((inf) => (
                    <div
                      key={inf.inferredId}
                      className="p-2 rounded-lg bg-white dark:bg-[#070c20] border border-emerald-400/30 text-[11px] font-mono space-y-0.5"
                    >
                      <div className="text-slate-900 dark:text-white font-semibold">
                        [{inf.inferredId}] {inf.subject} <span className="text-emerald-400">{inf.predicate}</span>{' '}
                        {inf.object}
                      </div>
                      <div className="text-slate-500">
                        From: {inf.sourceFactRefs.join(' + ')} via {inf.ruleName}
                      </div>
                    </div>
                  ))}
                  {forwardResult.inferredFacts.length === 0 && (
                    <div className="text-xs text-slate-500 py-4 text-center">No new facts inferred with active rules.</div>
                  )}
                </div>
              </motion.div>
            </div>
          </GlassCard>
        )
      )}

      {/* Backward Chaining & IF-THEN Rules Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassCard className="lg:col-span-5 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-cyan-400" />
              <span>Backward Chaining Goal Verification</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Verify whether a target SPO goal can be proven from direct facts or chained IF–THEN rules.
            </p>
          </div>

          <form onSubmit={handleRunBackward} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={goalSubject}
                onChange={(e) => setGoalSubject(e.target.value)}
                placeholder="Subject (or blank)"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={goalPredicate}
                onChange={(e) => setGoalPredicate(e.target.value)}
                placeholder="Predicate *"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={goalObject}
                onChange={(e) => setGoalObject(e.target.value)}
                placeholder="Object (or blank)"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-[0_0_16px_rgba(59,130,246,0.35)] transition-all"
            >
              Prove Goal via Backward Chaining
            </button>
          </form>

          {backwardProof && (
            <div className="pt-2 border-t border-slate-200 dark:border-blue-500/15">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Goal Proof Tree</div>
              <ProofTreeView node={backwardProof} />
            </div>
          )}
        </GlassCard>

        <GlassCard className="lg:col-span-7 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">IF–THEN Inference Rules</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Toggle active rules or define new Horn-clause implication rules.
            </p>
          </div>

          <form onSubmit={handleAddRule} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="text"
              value={newRuleName}
              onChange={(e) => setNewRuleName(e.target.value)}
              placeholder="Rule Name"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              value={newAnt1}
              onChange={(e) => setNewAnt1(e.target.value)}
              placeholder="IF pred1"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              value={newAnt2}
              onChange={(e) => setNewAnt2(e.target.value)}
              placeholder="AND pred2 (opt)"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              value={newCons}
              onChange={(e) => setNewCons(e.target.value)}
              placeholder="THEN pred"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-medium flex items-center justify-center gap-1 shadow-[0_0_16px_rgba(124,58,237,0.35)] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Rule</span>
            </button>
          </form>

          <div className="divide-y divide-slate-200 dark:divide-blue-500/15 max-h-72 overflow-y-auto">
            {rules.map((rule) => (
              <div key={rule.id} className="py-2.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{rule.rule_name}</div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                    {rule.condition} <span className="text-cyan-500 dark:text-cyan-400">{rule.conclusion}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleRule(rule)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                      rule.enabled === 1
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-blue-500/25 text-slate-500'
                    }`}
                  >
                    {rule.enabled === 1 ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRule(rule.id)}
                    aria-label="Delete rule"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
