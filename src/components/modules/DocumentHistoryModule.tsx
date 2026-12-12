import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  MessageSquare,
  Network,
  Trash2,
  X,
  History,
  CloudUpload,
  Search,
  LayoutGrid,
  Table2,
  FileText,
} from 'lucide-react';
import { motion } from 'motion/react';
import { api } from '../../lib/api';
import { DocumentItem, FactItem, ModuleId } from '../../types';
import { PageHeader } from '../ui/PageHeader';
import { GlassCard } from '../ui/GlassCard';
import { Skeleton } from '../ui/Skeleton';
import { useToast } from '../ui/ToastProvider';

export function DocumentHistoryModule({
  onNavigate,
  onSelectDocument,
}: {
  onNavigate: (mod: ModuleId) => void;
  onSelectDocument: (docId: number) => void;
}) {
  const { pushToast } = useToast();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'PDF' | 'DOCX' | 'TXT'>('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [inspecting, setInspecting] = useState<{ document: DocumentItem; facts: FactItem[] } | null>(null);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDocuments();
      setDocuments(res.documents);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleInspect = async (id: number) => {
    const res = await api.getDocumentDetail(id);
    setInspecting({ document: res.document, facts: res.facts });
  };

  const handleDelete = async (doc: DocumentItem) => {
    await api.deleteDocument(doc.id);
    if (inspecting?.document.id === doc.id) setInspecting(null);
    pushToast({
      title: 'Document deleted',
      description: `Removed "${doc.filename}" and its associated triples.`,
      variant: 'info',
    });
    loadDocs();
  };

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchesFormat = formatFilter === 'ALL' || doc.file_type.toUpperCase() === formatFilter;
      const matchesSearch =
        !q ||
        doc.filename.toLowerCase().includes(q) ||
        doc.file_type.toLowerCase().includes(q) ||
        doc.processing_status.toLowerCase().includes(q);
      return matchesFormat && matchesSearch;
    });
  }, [documents, searchQuery, formatFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={History}
        iconGradient="from-sky-500 via-indigo-500 to-violet-600"
        title="Document"
        accent="History"
        subtitle="Inspect ingested documents, reopen them in the 3D Knowledge Graph or QA workspace, or manage archive records."
        actions={
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:to-violet-500 text-white text-xs font-semibold shadow-[0_0_20px_rgba(56,189,248,0.35)] whitespace-nowrap shrink-0"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>Upload New Document</span>
          </button>
        }
      />

      {/* Search, Format Filter Tabs & View Mode Bar */}
      <GlassCard className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents by name..."
              className="w-full pl-9 pr-3.5 py-2 rounded-full border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0e183b] border border-slate-200 dark:border-blue-500/20">
            {(['ALL', 'PDF', 'DOCX', 'TXT'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  formatFilter === fmt
                    ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-3">
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {filteredDocuments.length} of {documents.length} documents
          </span>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0e183b] border border-slate-200 dark:border-blue-500/20">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Card view"
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'cards' ? 'bg-blue-600 text-white' : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'table' ? 'bg-blue-600 text-white' : 'text-slate-500 dark:text-slate-300'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Document Grid or Table */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : filteredDocuments.length === 0 ? (
        <GlassCard className="p-12 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {documents.length === 0 ? 'No documents stored' : 'No matching documents found'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {documents.length === 0
              ? 'Upload a PDF, DOCX, or TXT file to populate the Knowledge Base.'
              : 'Try adjusting your search query or format filter.'}
          </p>
        </GlassCard>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDocuments.map((doc) => (
            <motion.div
              key={doc.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
            >
              <GlassCard hoverable className="p-5 flex flex-col justify-between gap-4 h-full">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-[0_0_16px_rgba(56,189,248,0.35)]">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">{doc.filename}</h3>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                        {doc.file_type}
                        {doc.ocr_used ? ' (OCR)' : ''} · {doc.page_count} page(s)
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium capitalize text-emerald-500 dark:text-emerald-400 shrink-0">
                    {doc.processing_status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-200/80 dark:border-blue-500/15 text-xs">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Facts</div>
                    <div className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                      {doc.fact_count || 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Entities</div>
                    <div className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                      {doc.entity_count || 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Questions</div>
                    <div className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                      {doc.question_count || 0}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                    {new Date(doc.upload_date).toLocaleDateString()}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleInspect(doc.id)}
                      title="Preview raw text and facts"
                      className="p-2 rounded-lg border border-slate-300 dark:border-blue-500/25 hover:border-cyan-400 text-slate-600 dark:text-slate-300 hover:text-cyan-400 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDocument(doc.id);
                        onNavigate('knowledge-base');
                      }}
                      title="Open in 3D Knowledge Base"
                      className="p-2 rounded-lg border border-slate-300 dark:border-blue-500/25 hover:border-violet-400 text-slate-600 dark:text-slate-300 hover:text-violet-400 transition-colors"
                    >
                      <Network className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDocument(doc.id);
                        onNavigate('ask');
                      }}
                      title="Ask Document"
                      className="p-2 rounded-lg border border-slate-300 dark:border-blue-500/25 hover:border-cyan-400 text-slate-600 dark:text-slate-300 hover:text-cyan-400 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc)}
                      title="Delete document"
                      className="p-2 rounded-lg border border-slate-300 dark:border-blue-500/25 hover:border-rose-400 text-slate-400 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      ) : (
        <GlassCard className="p-5">
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-blue-500/15">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-[#0e183b] text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-3 px-3 font-medium">Document Name</th>
                  <th className="py-3 px-3 font-medium">Format</th>
                  <th className="py-3 px-3 font-medium">Upload Date</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium text-right">Extracted Facts</th>
                  <th className="py-3 px-3 font-medium text-right">Questions Asked</th>
                  <th className="py-3 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-blue-500/15">
                {filteredDocuments.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-100/70 dark:hover:bg-blue-500/10">
                    <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">{doc.filename}</td>
                    <td className="py-3 px-3 font-mono text-cyan-500 dark:text-cyan-400">
                      {doc.file_type}
                      {doc.ocr_used ? ' (OCR)' : ''}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {new Date(doc.upload_date).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-emerald-500 dark:text-emerald-400 font-medium capitalize">
                      {doc.processing_status}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                      {doc.fact_count || 0}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                      {doc.question_count || 0}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleInspect(doc.id)}
                          title="Preview raw text and facts"
                          className="p-1.5 rounded-lg border border-slate-300 dark:border-blue-500/25 hover:border-cyan-400 text-slate-600 dark:text-slate-300 hover:text-cyan-400 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDocument(doc.id);
                            onNavigate('knowledge-base');
                          }}
                          title="Open in 3D Knowledge Base"
                          className="p-1.5 rounded-lg border border-slate-300 dark:border-blue-500/25 hover:border-violet-400 text-slate-600 dark:text-slate-300 hover:text-violet-400 transition-colors"
                        >
                          <Network className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDocument(doc.id);
                            onNavigate('ask');
                          }}
                          title="Ask Document"
                          className="p-1.5 rounded-lg border border-slate-300 dark:border-blue-500/25 hover:border-cyan-400 text-slate-600 dark:text-slate-300 hover:text-cyan-400 transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          title="Delete document"
                          className="p-1.5 rounded-lg border border-slate-300 dark:border-blue-500/25 hover:border-rose-400 text-slate-400 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* Reopened Document Inspector Panel */}
      {inspecting && (
        <GlassCard className="p-5 border-cyan-400/40 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-blue-500/15">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Reopened Document: {inspecting.document.filename}
              </h2>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {inspecting.document.page_count} page(s) · {inspecting.facts.length} extracted facts
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInspecting(null)}
              aria-label="Close inspector"
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-blue-500/15 text-slate-500 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">Stored Document Text</div>
              <pre className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#070c20] border border-slate-200 dark:border-blue-500/20 text-xs text-slate-700 dark:text-slate-300 max-h-64 overflow-y-auto whitespace-pre-wrap">
                {inspecting.document.raw_text || '(Empty)'}
              </pre>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Extracted SPO Facts ({inspecting.facts.length})
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1.5">
                {inspecting.facts.map((f) => (
                  <div
                    key={f.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#070c20] border border-slate-200 dark:border-blue-500/20 text-xs font-mono flex items-center justify-between gap-2"
                  >
                    <span className="text-slate-800 dark:text-slate-200">
                      {f.subject} <span className="text-cyan-400">{f.predicate}</span> {f.object}
                    </span>
                    <span className="text-slate-500 shrink-0">p.{f.page_number}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
