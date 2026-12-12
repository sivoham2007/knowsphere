import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Network, Layers, GitBranch, Box, MessageSquareMore, RotateCcw, AlertCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { EntityItem, FactItem, GraphEdge, GraphNode } from '../../types';
import { KnowledgeGraph3D } from '../three/KnowledgeGraph3D';
import { PageHeader } from '../ui/PageHeader';
import { GlassCard } from '../ui/GlassCard';
import { AnimatedCounter } from '../ui/AnimatedCounter';
import { Skeleton, TableSkeleton } from '../ui/Skeleton';

export function KnowledgeBaseModule({
  initialDocumentId,
  initialSearch = '',
  onAskEntity,
}: {
  initialDocumentId?: number | null;
  initialSearch?: string;
  onAskEntity?: (entityName: string) => void;
}) {
  const [documentId, setDocumentId] = useState<number | null>(initialDocumentId || null);
  const [search, setSearch] = useState(initialSearch);
  const [predicate, setPredicate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    totals: { facts: number; filteredFacts: number; entities: number; relationships: number };
    documents: Array<{ id: number; filename: string }>;
    predicates: string[];
    facts: FactItem[];
    entities: EntityItem[];
    graph: { nodes: GraphNode[]; edges: GraphEdge[] };
  } | null>(null);

  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);

  const loadKB = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getKnowledgeBase({ documentId, search, predicate });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Knowledge Base.');
    } finally {
      setLoading(false);
    }
  }, [documentId, search, predicate]);

  useEffect(() => {
    loadKB();
  }, [loadKB]);

  const relatedFactsForNode = useMemo(() => {
    if (!selectedNode || !data) return [];
    return data.facts.filter(
      (f) =>
        f.subject.toLowerCase() === selectedNode.id.toLowerCase() ||
        f.object.toLowerCase() === selectedNode.id.toLowerCase()
    );
  }, [selectedNode, data]);

  const hasActiveFilters = Boolean(documentId || search.trim() || predicate);

  const resetFilters = () => {
    setDocumentId(null);
    setSearch('');
    setPredicate('');
    setSelectedNode(null);
    setSelectedEdge(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Network}
        iconGradient="from-blue-500 via-indigo-500 to-violet-600"
        title="Knowledge Base"
        accent="Explorer"
        subtitle="Interactive 3D Subject–Predicate–Object constellation and structured triple registry."
        actions={
          <>
            <select
              value={documentId ?? ''}
              onChange={(e) => {
                setDocumentId(e.target.value ? Number(e.target.value) : null);
                setSelectedNode(null);
                setSelectedEdge(null);
              }}
              aria-label="Filter by document"
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="">All Documents</option>
              {data?.documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename}
                </option>
              ))}
            </select>

            <select
              value={predicate}
              onChange={(e) => setPredicate(e.target.value)}
              aria-label="Filter by predicate"
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="">All Predicates</option>
              {data?.predicates.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter subject, predicate, object..."
                className="pl-9 pr-3.5 py-2 rounded-full border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-cyan-400 w-56 sm:w-60"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 text-xs text-slate-600 dark:text-slate-300 hover:border-cyan-400/50 inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </>
        }
      />

      {error && (
        <div className="p-3.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Glowing Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {loading && !data ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)
        ) : (
          <>
            <GlassCard hoverable className="p-4 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-[0_0_20px_rgba(56,189,248,0.4)] shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Total Facts (Filtered)</div>
                <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  <AnimatedCounter value={data?.totals.filteredFacts ?? 0} />{' '}
                  <span className="text-xs font-mono font-normal text-slate-500">
                    / {data?.totals.facts ?? 0}
                  </span>
                </div>
              </div>
            </GlassCard>

            <GlassCard hoverable className="p-4 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-[0_0_20px_rgba(139,92,246,0.4)] shrink-0">
                <Network className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Total Entities</div>
                <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  <AnimatedCounter value={data?.totals.entities ?? 0} />
                </div>
              </div>
            </GlassCard>

            <GlassCard hoverable className="p-4 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-white shadow-[0_0_20px_rgba(45,212,191,0.4)] shrink-0">
                <GitBranch className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Relationship Predicates</div>
                <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  <AnimatedCounter value={data?.totals.relationships ?? 0} />
                </div>
              </div>
            </GlassCard>
          </>
        )}
      </div>

      {/* 3D Graph Viewport + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-blue-500/25 shadow-[0_0_32px_rgba(56,189,248,0.12)]">
          {loading && !data ? (
            <Skeleton className="h-[480px] rounded-none" />
          ) : (
            <KnowledgeGraph3D
              nodes={data?.graph.nodes || []}
              edges={data?.graph.edges || []}
              selectedNodeId={selectedNode?.id || null}
              onSelectNode={(n) => {
                setSelectedNode(n);
                setSelectedEdge(null);
              }}
              selectedEdgeId={selectedEdge?.id || null}
              onSelectEdge={(e) => {
                setSelectedEdge(e);
                setSelectedNode(null);
              }}
            />
          )}
        </div>

        {/* Entity / Relationship Inspector */}
        <GlassCard className="lg:col-span-4 p-5 min-h-[480px] flex flex-col">
          <div className="flex items-center gap-2 pb-3.5 border-b border-slate-200 dark:border-blue-500/15">
            <Box className="w-4 h-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Node &amp; Relationship Inspector
            </h2>
          </div>

          {selectedNode ? (
            <div className="mt-4 space-y-4 flex-1 overflow-y-auto">
              <div className="p-3.5 rounded-xl border border-cyan-500/25 bg-slate-50 dark:bg-[#0e183b]/80 space-y-2">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Selected Entity</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{selectedNode.label}</div>
                  <div className="text-xs text-cyan-600 dark:text-cyan-400 mt-1">
                    Type: {selectedNode.entityType} · Degree: {selectedNode.degree}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Sources: {selectedNode.documents.join(', ')}
                  </div>
                </div>
                {onAskEntity && (
                  <button
                    type="button"
                    onClick={() => onAskEntity(selectedNode.label)}
                    className="w-full mt-2 px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all"
                  >
                    <MessageSquareMore className="w-3.5 h-3.5" />
                    <span>Query About "{selectedNode.label}"</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Connected Triples ({relatedFactsForNode.length})
                </div>
                {relatedFactsForNode.map((f) => (
                  <div
                    key={f.id}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-blue-500/20 bg-slate-50 dark:bg-[#070c20] text-xs space-y-1"
                  >
                    <div className="font-mono text-slate-800 dark:text-slate-200">
                      <span className="font-semibold">{f.subject}</span>{' '}
                      <span className="text-cyan-500 dark:text-cyan-400">{f.predicate}</span>{' '}
                      <span className="font-semibold">{f.object}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {f.source_document} · Page {f.page_number} · {f.extraction_method}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : selectedEdge ? (
            <div className="mt-4 space-y-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Selected Relationship Triple</div>
              <div className="p-3.5 rounded-xl border border-cyan-400/35 bg-blue-500/10 font-mono text-xs text-slate-900 dark:text-cyan-100 space-y-1.5">
                <div>Subject: {selectedEdge.source}</div>
                <div>Predicate: {selectedEdge.predicate}</div>
                <div>Object: {selectedEdge.target}</div>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 tabular-nums">
                <div>Document: {selectedEdge.sourceDocument}</div>
                <div>Page Number: {selectedEdge.pageNumber}</div>
                <div>Method: {selectedEdge.extractionMethod}</div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between mt-4">
              <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Click any node or glowing edge in the 3D Knowledge Graph to inspect entity types, connected
                Subject–Predicate–Object triples, document references, and page numbers.
              </div>
              <div className="mt-4 p-4 rounded-xl border border-slate-200 dark:border-blue-500/20 bg-slate-50 dark:bg-[#0e183b]/60 space-y-2.5">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">Entity Color Legend</div>
                <div className="grid grid-cols-2 gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
                    <span>Person</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-violet-500 shadow-[0_0_8px_#8b5cf6]" />
                    <span>Organization</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                    <span>Location</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b]" />
                    <span>Technology</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-[0_0_8px_#6366f1]" />
                    <span>Concept</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-pink-500 shadow-[0_0_8px_#ec4899]" />
                    <span>Date / Metric</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Searchable Structured Facts Table */}
      <GlassCard className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Structured Subject–Predicate–Object Facts Table
          </h2>
          <span className="text-xs font-mono tabular-nums text-cyan-500 dark:text-cyan-400">
            {data?.facts.length || 0} rows
          </span>
        </div>

        {loading && !data ? (
          <TableSkeleton rows={5} cols={6} />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-blue-500/15">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-[#0e183b] text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-3 px-3 font-medium">ID</th>
                  <th className="py-3 px-3 font-medium">Subject</th>
                  <th className="py-3 px-3 font-medium">Predicate</th>
                  <th className="py-3 px-3 font-medium">Object</th>
                  <th className="py-3 px-3 font-medium">Source Document</th>
                  <th className="py-3 px-3 font-medium text-right">Page</th>
                  <th className="py-3 px-3 font-medium">Extraction Rule</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-blue-500/15">
                {data?.facts.map((fact) => (
                  <tr
                    key={fact.id}
                    onClick={() => {
                      const node = data.graph.nodes.find((n) => n.id === fact.subject) || null;
                      setSelectedNode(node);
                    }}
                    className="hover:bg-slate-100/70 dark:hover:bg-blue-500/10 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">F-{fact.id}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">{fact.subject}</td>
                    <td className="py-2.5 px-3 font-mono text-cyan-600 dark:text-cyan-400">{fact.predicate}</td>
                    <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200">{fact.object}</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{fact.source_document}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">{fact.page_number}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{fact.extraction_method}</td>
                  </tr>
                ))}
                {(!data || data.facts.length === 0) && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      <div className="space-y-2">
                        <div>No matching triples found for the current filter.</div>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="px-3 py-1.5 rounded-lg border border-blue-500/30 text-xs text-cyan-500 hover:bg-blue-500/10"
                          >
                            Reset Filters
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
