import { useEffect, useState } from 'react';
import { Moon, Sun, Trash2, ShieldCheck, Settings, Save, LogOut, Mail, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../ui/PageHeader';
import { GlassCard } from '../ui/GlassCard';
import { useToast } from '../ui/ToastProvider';

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-slate-200 dark:border-blue-500/20 bg-slate-50/80 dark:bg-[#0e183b]/65">
      <div>
        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{label}</div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
          checked ? 'bg-gradient-to-r from-cyan-400 to-blue-600' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModule({
  theme,
  onToggleTheme,
}: {
  theme: 'dark' | 'light';
  onToggleTheme: (next: 'dark' | 'light') => void;
}) {
  const { user, logout } = useAuth();
  const { pushToast } = useToast();
  const [maxDepth, setMaxDepth] = useState('5');
  const [ocrDefault, setOcrDefault] = useState(false);
  const [dedup, setDedup] = useState(true);
  const [saving, setSaving] = useState(false);
  const [systemInfo, setSystemInfo] = useState<{
    appName: string;
    engine: string;
    nlpUsed: boolean;
    ragUsed: boolean;
    vectorDbUsed: boolean;
    llmUsed: boolean;
    database: string;
    supportedFormats: string[];
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    api.getSettings().then((res) => {
      setMaxDepth(res.settings.max_inference_depth || '5');
      setOcrDefault(res.settings.ocr_enabled_default === 'true');
      setDedup(res.settings.deduplicate_triples !== 'false');
      setSystemInfo(res.systemInfo);
    });
  }, []);

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      await api.updateSettings({
        max_inference_depth: maxDepth,
        ocr_enabled_default: ocrDefault,
        deduplicate_triples: dedup,
        theme: theme === 'dark' ? 'obsidian-navy' : 'slate-light',
      });
      pushToast({
        title: 'Settings saved',
        description: `Inference depth set to ${maxDepth} hops.`,
        variant: 'success',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearDocuments = async () => {
    await api.clearAllDocuments();
    setConfirmClear(false);
    pushToast({
      title: 'Knowledge Base cleared',
      description: 'All documents, facts, entities, and question logs were permanently removed from your workspace.',
      variant: 'info',
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        icon={Settings}
        iconGradient="from-blue-500 via-indigo-500 to-violet-600"
        title="System"
        accent="Settings"
        subtitle="Manage your account session, interface theme, Knowledge Base inference limits, and workspace storage."
      />

      {/* Authenticated Account Card */}
      {user && (
        <GlassCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.full_name}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border border-cyan-400/40 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center text-sm font-bold text-white shrink-0">
                {user.full_name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {user.full_name}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span className="inline-flex items-center gap-1 truncate">
                  <Mail className="w-3 h-3 text-cyan-400 shrink-0" />
                  {user.email}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-500 dark:text-emerald-400">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  Verified
                </span>
                {user.google_connected && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-500 dark:text-sky-300">Google Connected</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => logout()}
            className="px-4 py-2 rounded-xl border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-2 self-start sm:self-auto shrink-0 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </GlassCard>
      )}

      {/* Theme Settings */}
      <GlassCard className="p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Interface Theme</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onToggleTheme('dark')}
            className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
              theme === 'dark'
                ? 'border-cyan-400/50 bg-gradient-to-r from-blue-600/20 to-violet-600/20 text-cyan-300 shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                : 'border-slate-300 dark:border-blue-500/20 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Moon className="w-4 h-4" />
            <span>Deep Obsidian Navy (Dark)</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleTheme('light')}
            className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
              theme === 'light'
                ? 'border-blue-500 bg-blue-500/15 text-blue-600'
                : 'border-slate-300 dark:border-blue-500/20 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Sun className="w-4 h-4" />
            <span>Crisp Slate (Light)</span>
          </button>
        </div>
      </GlassCard>

      {/* Knowledge Base Config */}
      <GlassCard className="p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Knowledge Base &amp; Inference Config
        </h2>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Max Forward-Chaining Inference Depth
          </label>
          <select
            value={maxDepth}
            onChange={(e) => setMaxDepth(e.target.value)}
            className="w-full sm:w-64 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0e183b] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
          >
            {[2, 3, 4, 5, 7, 10].map((d) => (
              <option key={d} value={String(d)}>
                {d} Reasoning Hops
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ToggleSwitch
            checked={ocrDefault}
            onChange={setOcrDefault}
            label="Default Tesseract OCR"
            description="Enable raster OCR extraction automatically for uploaded files."
          />
          <ToggleSwitch
            checked={dedup}
            onChange={setDedup}
            label="Deduplicate SPO Triples"
            description="Prevent duplicate Subject–Predicate–Object triples on the same page."
          />
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSaveConfig}
          className="px-5 py-2.5 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 hover:from-cyan-300 hover:to-violet-500 text-white text-xs font-semibold shadow-[0_0_18px_rgba(56,189,248,0.35)] transition-all inline-flex items-center gap-2"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
        </button>
      </GlassCard>

      {/* System Info */}
      {systemInfo && (
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Application &amp; Architecture Information
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Application:</span>{' '}
                <span className="font-medium text-slate-900 dark:text-white">{systemInfo.appName}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Reasoning Architecture:</span>{' '}
                <span className="font-medium text-slate-900 dark:text-white">{systemInfo.engine}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Database Engine:</span>{' '}
                <span className="font-mono text-cyan-500 dark:text-cyan-400">{systemInfo.database}</span>
              </div>
            </div>

            <div className="space-y-1.5 font-mono text-[11px]">
              <div className="text-emerald-500 dark:text-emerald-400">NLP Libraries Used: {String(systemInfo.nlpUsed)}</div>
              <div className="text-emerald-500 dark:text-emerald-400">RAG / Embeddings Used: {String(systemInfo.ragUsed)}</div>
              <div className="text-emerald-500 dark:text-emerald-400">Vector Database Used: {String(systemInfo.vectorDbUsed)}</div>
              <div className="text-emerald-500 dark:text-emerald-400">LLM API QA Used: {String(systemInfo.llmUsed)}</div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-blue-500/15">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Supported Document Formats</div>
            <div className="text-xs text-slate-800 dark:text-slate-200">
              {systemInfo.supportedFormats.join(' · ')}
            </div>
          </div>
        </GlassCard>
      )}

      {/* Storage Reset */}
      <GlassCard className="p-5 border-rose-500/35 space-y-3">
        <h2 className="text-base font-semibold text-rose-500 dark:text-rose-400">Clear Stored Documents</h2>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Permanently remove all uploaded documents, extracted SPO facts, entities, question history, and evaluation logs.
        </p>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="px-4 py-2 rounded-xl border border-rose-500/40 text-rose-500 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-medium flex items-center gap-2 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Stored Documents</span>
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClearDocuments}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium"
            >
              Confirm Permanent Clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-blue-500/25 text-xs text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
