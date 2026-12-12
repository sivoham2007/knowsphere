import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  CloudUpload,
  Loader2,
  ScanLine,
  AlertCircle,
  Sparkles,
  ArrowRight,
  FileCheck2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { api } from '../../lib/api';
import { GlassCard } from '../ui/GlassCard';
import { PageHeader } from '../ui/PageHeader';
import { useToast } from '../ui/ToastProvider';

const PIPELINE_STEPS = [
  'Upload',
  'Text Extraction',
  'Rule-Based Fact Extraction',
  'Entity Identification',
  'Relationship Identification',
  'Knowledge Base Construction',
  'Storage',
];

const SAMPLE_SNIPPET = `Dr. Maya Lin works at QuantumGrid Labs.
QuantumGrid Labs is headquartered in Singapore.
QuantumGrid Labs developed GridCore OS.
GridCore OS powers Autonomous Microgrids.`;

export function DocumentUploadModule({
  onUploadComplete,
}: {
  onUploadComplete: (docId: number) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { pushToast } = useToast();
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [enableOcr, setEnableOcr] = useState(false);
  const [mode, setMode] = useState<'file' | 'text'>('file');
  const [textTitle, setTextTitle] = useState('');
  const [textBody, setTextBody] = useState('');
  const [processing, setProcessing] = useState(false);
  const [activeStageIdx, setActiveStageIdx] = useState<number>(-1);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    documentId: number;
    filename: string;
    previewText: string;
    triples: Array<{
      subject: string;
      predicate: string;
      object: string;
      pageNumber: number;
      extractionMethod: string;
    }>;
    entities: Array<{ entityName: string; entityType: string }>;
    pipelineStages: Array<{ stage: string; status: string; detail: string }>;
  } | null>(null);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const allowed = ['pdf', 'docx', 'txt', 'png', 'jpg', 'jpeg'];
    if (!allowed.includes(ext)) {
      const msg = `Unsupported file extension ".${ext}". Please select PDF, DOCX, TXT, or PNG/JPG (OCR).`;
      setError(msg);
      pushToast({ title: 'Unsupported file format', description: msg, variant: 'error' });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('File exceeds the 15 MB maximum limit.');
      return;
    }
    setSelectedFile(file);
    if (['png', 'jpg', 'jpeg'].includes(ext)) {
      setEnableOcr(true);
    }
  };

  const handleProcessUpload = async () => {
    setError(null);
    setResult(null);
    setProcessing(true);
    setActiveStageIdx(0);

    const timer = window.setInterval(() => {
      setActiveStageIdx((prev) => (prev < PIPELINE_STEPS.length - 2 ? prev + 1 : prev));
    }, 220);

    try {
      if (mode === 'file') {
        if (!selectedFile) {
          throw new Error('Select a document file first.');
        }
        const res = await api.uploadDocument(selectedFile, enableOcr);
        window.clearInterval(timer);
        setActiveStageIdx(PIPELINE_STEPS.length - 1);
        setResult({
          documentId: res.document.id,
          filename: res.document.filename,
          previewText: res.previewText,
          triples: res.triples,
          entities: res.entities,
          pipelineStages: res.pipelineStages,
        });
        pushToast({
          title: 'Knowledge Base updated',
          description: `Extracted ${res.triples.length} SPO triples and ${res.entities.length} entities from ${res.document.filename}.`,
          variant: 'success',
        });
      } else {
        if (!textTitle.trim() || !textBody.trim()) {
          throw new Error('Provide both a document title and structured text content.');
        }
        const res = await api.ingestTextDocument(textTitle, textBody);
        window.clearInterval(timer);
        setActiveStageIdx(PIPELINE_STEPS.length - 1);
        setResult({
          documentId: res.document.id,
          filename: res.document.filename,
          previewText: res.previewText,
          triples: res.triples,
          entities: res.entities,
          pipelineStages: [
            { stage: 'Upload', status: 'completed', detail: res.document.filename },
            { stage: 'Text Extraction', status: 'completed', detail: `${res.previewText.length} characters` },
            { stage: 'Rule-Based Fact Extraction', status: 'completed', detail: `${res.triples.length} SPO triples` },
            { stage: 'Entity Identification', status: 'completed', detail: `${res.entities.length} typed entities` },
            { stage: 'Relationship Identification', status: 'completed', detail: 'Predicates indexed' },
            { stage: 'Knowledge Base Construction', status: 'completed', detail: 'Relational tables built' },
            { stage: 'Storage', status: 'completed', detail: `Committed as Document #${res.document.id}` },
          ],
        });
        pushToast({
          title: 'Text document indexed',
          description: `Committed ${res.triples.length} facts to SQLite Knowledge Base.`,
          variant: 'success',
        });
      }
    } catch (err) {
      window.clearInterval(timer);
      setActiveStageIdx(-1);
      const message = err instanceof Error ? err.message : 'Document processing failed.';
      setError(message);
      pushToast({ title: 'Ingestion failed', description: message, variant: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  const progressPct = result
    ? 100
    : processing && activeStageIdx >= 0
      ? Math.round(((activeStageIdx + 1) / PIPELINE_STEPS.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={CloudUpload}
        iconGradient="from-cyan-400 via-blue-500 to-violet-600"
        title="Document Upload &"
        accent="Ingestion"
        subtitle="Extract structured Subject–Predicate–Object triples from PDF, DOCX, TXT, and scanned pages."
        actions={
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0e183b] border border-slate-200 dark:border-blue-500/25">
            <button
              type="button"
              onClick={() => setMode('file')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                mode === 'file'
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-[0_0_14px_rgba(79,70,229,0.45)]'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              File Upload
            </button>
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                mode === 'text'
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-[0_0_14px_rgba(79,70,229,0.45)]'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Paste Text
            </button>
          </div>
        }
      />

      {/* Deterministic Pipeline Strip + Animated Progress Bar */}
      <GlassCard className="p-4 space-y-3 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[700px] gap-2">
          {PIPELINE_STEPS.map((step, idx) => {
            const completed = result ? true : idx < activeStageIdx;
            const current = processing && idx === activeStageIdx;
            return (
              <React.Fragment key={step}>
                <div className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-mono font-semibold shrink-0 transition-all ${
                      completed
                        ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.5)]'
                        : current
                          ? 'bg-gradient-to-br from-cyan-400 to-blue-600 text-white shadow-[0_0_14px_rgba(56,189,248,0.6)] scale-105'
                          : 'bg-slate-100 dark:bg-[#0e183b] text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-blue-500/25'
                    }`}
                  >
                    {completed ? '✓' : idx + 1}
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      completed || current ? 'text-slate-900 dark:text-cyan-200' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {step}
                  </span>
                </div>
                {idx < PIPELINE_STEPS.length - 1 && (
                  <div className="h-[2px] flex-1 bg-slate-200 dark:bg-blue-900/50 min-w-[16px] overflow-hidden rounded-full">
                    <div
                      className={`h-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-300 ${
                        completed ? 'w-full' : current ? 'w-1/2' : 'w-0'
                      }`}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {(processing || result) && (
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-blue-950/70 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500"
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.25 }}
            />
          </div>
        )}
      </GlassCard>

      {/* Upload Dropzone & Extraction Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassCard className="lg:col-span-5 p-6 space-y-5">
          {mode === 'file' ? (
            <>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleFilePick(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`relative cursor-pointer rounded-2xl border-2 border-dashed p-9 text-center transition-all ${
                  dragActive
                    ? 'border-cyan-400 bg-cyan-500/10 shadow-[0_0_28px_rgba(56,189,248,0.25)] scale-[1.01]'
                    : 'border-slate-300 dark:border-blue-500/35 hover:border-cyan-400/75 bg-slate-50/70 dark:bg-[#0e183b]/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
                  className="hidden"
                  onChange={(e) => handleFilePick(e.target.files?.[0])}
                />
                <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 flex items-center justify-center text-white shadow-[0_0_24px_rgba(56,189,248,0.45)] mb-4">
                  <CloudUpload className="w-7 h-7" />
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Drop PDF, DOCX, or TXT file here
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  or click to browse local files · max 15 MB
                </div>
                <div className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400/90 mt-3">
                  PDF · DOCX · TXT · PNG/JPG (OCR)
                </div>
              </div>

              {selectedFile && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3.5 rounded-xl border border-cyan-500/35 bg-slate-50 dark:bg-[#0e183b]/90 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shrink-0 shadow-md">
                      <FileCheck2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {selectedFile.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {(selectedFile.size / 1024).toFixed(2)} KB · Ready for extraction
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedFile(null)}
                    className="text-xs text-slate-500 hover:text-rose-400 shrink-0 px-2 py-1"
                  >
                    Clear
                  </button>
                </motion.div>
              )}

              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-blue-500/20 bg-slate-50/70 dark:bg-[#0e183b]/60 cursor-pointer hover:border-cyan-400/40 transition-colors">
                <input
                  type="checkbox"
                  checked={enableOcr}
                  onChange={(e) => setEnableOcr(e.target.checked)}
                  className="mt-0.5 rounded border-slate-400 text-blue-600 focus:ring-cyan-400"
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <ScanLine className="w-3.5 h-3.5 text-violet-400" />
                    <span>Enable Optional Tesseract OCR</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Converts scanned raster pages into raw character text prior to rule extraction.
                  </p>
                </div>
              </label>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Direct Text Ingestion
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTextTitle('QuantumGrid_Lab_Brief');
                    setTextBody(SAMPLE_SNIPPET);
                  }}
                  className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline"
                >
                  Load Sample Text
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Document Title
                </label>
                <input
                  type="text"
                  value={textTitle}
                  onChange={(e) => setTextTitle(e.target.value)}
                  placeholder="e.g., Robotics_Lab_Brief"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Declarative Document Text
                </label>
                <textarea
                  rows={8}
                  value={textBody}
                  onChange={(e) => setTextBody(e.target.value)}
                  placeholder="Sarah Jenkins works at DeepMind.&#10;DeepMind is headquartered in UK.&#10;DeepMind developed AlphaFold."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-500 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            type="button"
            disabled={processing || (mode === 'file' ? !selectedFile : !textTitle.trim() || !textBody.trim())}
            onClick={handleProcessUpload}
            className="w-full py-3 px-5 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:via-blue-400 hover:to-violet-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-[0_0_24px_rgba(56,189,248,0.4)] transition-all flex items-center justify-center gap-2"
          >
            {processing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Extracting Knowledge Base...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Extract &amp; Build Knowledge Base</span>
              </>
            )}
          </motion.button>
        </GlassCard>

        {/* Extraction Preview & Triples Card */}
        <GlassCard className="lg:col-span-7 p-6 space-y-5">
          {!result ? (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center px-6">
              <div className="w-16 h-16 rounded-2xl border border-blue-500/25 bg-slate-100 dark:bg-[#0e183b]/80 flex items-center justify-center text-cyan-500 dark:text-cyan-400 mb-4 shadow-[0_0_24px_rgba(56,189,248,0.18)]">
                <FileText className="w-8 h-8" />
              </div>
              <div className="text-base font-semibold text-slate-800 dark:text-white">
                Ready for Knowledge Extraction
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md leading-relaxed">
                Upload a PDF, DOCX, or TXT file to inspect extracted page text, typed entities, and Subject–Predicate–Object
                triples indexed for your Knowledge Graph.
              </p>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200 dark:border-blue-500/15">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{result.filename}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {result.triples.length} facts · {result.entities.length} entities committed
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUploadComplete(result.documentId)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-medium shadow-[0_0_16px_rgba(124,58,237,0.45)] whitespace-nowrap shrink-0"
                >
                  <span>Open in 3D Explorer</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Extracted Text Preview
                </h3>
                <pre className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#070c20] border border-slate-200 dark:border-blue-500/20 text-xs text-slate-700 dark:text-slate-300 max-h-40 overflow-y-auto whitespace-pre-wrap">
                  {result.previewText || '(No text extracted)'}
                </pre>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Extracted Subject → Predicate → Object Triples ({result.triples.length})
                </h3>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-blue-500/20 bg-slate-50/50 dark:bg-[#070c20]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 dark:bg-[#0e183b] text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="py-2.5 px-3 font-medium">Subject</th>
                        <th className="py-2.5 px-3 font-medium">Predicate</th>
                        <th className="py-2.5 px-3 font-medium">Object</th>
                        <th className="py-2.5 px-3 font-medium text-right">Page</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-blue-500/15">
                      {result.triples.map((t, idx) => (
                        <tr key={idx} className="hover:bg-slate-100/70 dark:hover:bg-blue-500/10">
                          <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">{t.subject}</td>
                          <td className="py-2.5 px-3 font-mono text-cyan-500 dark:text-cyan-400">{t.predicate}</td>
                          <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200">{t.object}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">p.{t.pageNumber}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
