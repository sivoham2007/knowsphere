import React, { useEffect, useRef, useState } from 'react';
import {
  Home,
  CloudUpload,
  Network,
  MessageSquareMore,
  BrainCircuit,
  BarChart3,
  History,
  Settings,
  Menu,
  X,
  Search,
  Bell,
  HelpCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Globe,
  LogOut,
  User,
  Moon,
  Sun,
  FileText,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthUser, AuthViewMode, DashboardStats, ModuleId } from './types';
import { api } from './lib/api';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PortalTransitionProvider } from './context/PortalTransitionContext';
import { AuthPortal } from './components/auth/AuthPortal';
import { LandingPage } from './components/landing/LandingPage';
import { SidebarHologramGlobe3D } from './components/three/SidebarHologramGlobe3D';
import { DashboardModule } from './components/modules/DashboardModule';
import { DocumentUploadModule } from './components/modules/DocumentUploadModule';
import { KnowledgeBaseModule } from './components/modules/KnowledgeBaseModule';
import { AskDocumentModule } from './components/modules/AskDocumentModule';
import { ReasoningEngineModule } from './components/modules/ReasoningEngineModule';
import { EvaluationCenterModule } from './components/modules/EvaluationCenterModule';
import { DocumentHistoryModule } from './components/modules/DocumentHistoryModule';
import { SettingsModule } from './components/modules/SettingsModule';
import { ToastProvider, useToast } from './components/ui/ToastProvider';
import { Tooltip } from './components/ui/Tooltip';

interface NavItem {
  id: ModuleId;
  label: string;
  icon: typeof Home;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'upload', label: 'Document Upload', icon: CloudUpload },
  { id: 'knowledge-base', label: 'Knowledge Base', icon: Network },
  { id: 'ask', label: 'Ask Your Document', icon: MessageSquareMore },
  { id: 'reasoning', label: 'Reasoning Engine', icon: BrainCircuit },
  { id: 'evaluation', label: 'Evaluation Center', icon: BarChart3 },
  { id: 'history', label: 'Document History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function UserAvatar({ user, size = 'sm' }: { user: AuthUser; size?: 'sm' | 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const dimClass = size === 'md' ? 'w-9 h-9 text-xs' : 'w-7 h-7 text-xs';

  useEffect(() => {
    setImgFailed(false);
  }, [user.avatar_url]);

  if (user.avatar_url && !imgFailed) {
    return (
      <img
        src={user.avatar_url}
        alt={user.full_name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dimClass} rounded-full object-cover border border-cyan-400/40 shadow-[0_0_12px_rgba(56,189,248,0.3)] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dimClass} rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center font-bold text-white shadow-[0_0_12px_rgba(99,102,241,0.5)] shrink-0`}
    >
      {getInitials(user.full_name)}
    </div>
  );
}

function AppShell({
  user,
  onReturnToLanding,
}: {
  user: AuthUser;
  onReturnToLanding: () => void;
}) {
  const { logout } = useAuth();
  const { pushToast } = useToast();

  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('knowsphere_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [liveSummary, setLiveSummary] = useState<DashboardStats | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const headerActionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('knowsphere_sidebar_collapsed', String(sidebarCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  // Sync user theme preference once on sign-in
  useEffect(() => {
    api
      .getSettings()
      .then((res) => {
        if (res.settings?.theme === 'slate-light') {
          setTheme('light');
        } else if (res.settings?.theme === 'obsidian-navy') {
          setTheme('dark');
        }
      })
      .catch(() => {});
  }, [user.id]);

  // Load real workspace activity for header notifications
  useEffect(() => {
    api
      .getDashboardStats()
      .then((res) => setLiveSummary(res))
      .catch(() => {});
  }, [activeModule, user.id]);

  // Close popovers on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (headerActionsRef.current && !headerActionsRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setHelpOpen(false);
        setProfileOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setHelpOpen(false);
        setProfileOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleNavigate = (mod: ModuleId) => {
    setActiveModule(mod);
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setHelpOpen(false);
    setProfileOpen(false);
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      handleNavigate('knowledge-base');
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    setProfileOpen(false);
    try {
      await logout();
      pushToast({
        title: 'Signed out',
        description: 'Your session has been closed securely.',
        variant: 'info',
      });
    } finally {
      setSigningOut(false);
    }
  };

  const latestDoc = liveSummary?.recentDocuments?.[0];
  const latestAcc = liveSummary?.totals?.accuracy;

  return (
    <div className="min-h-screen flex bg-slate-100 dark:bg-[#050816] text-slate-900 dark:text-slate-100 relative overflow-x-hidden">
      {/* Ambient Radial Aura Backdrop (Dark Mode) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 hidden dark:block"
        style={{
          background:
            'radial-gradient(circle at 62% 14%, rgba(56, 189, 248, 0.14) 0%, rgba(139, 92, 246, 0.10) 28%, transparent 58%), radial-gradient(circle at 12% 88%, rgba(124, 58, 237, 0.15) 0%, transparent 45%)',
        }}
      />

      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 z-30 border-r border-slate-200/90 dark:border-blue-500/15 bg-white/95 dark:bg-[#070b1e]/95 glass-panel transition-[width] duration-300 ease-out ${
          sidebarCollapsed ? 'lg:w-[84px]' : 'lg:w-[248px]'
        }`}
      >
        {/* Collapse Toggle Button */}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((v) => !v)}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3.5 top-7 w-7 h-7 rounded-full border border-slate-300 dark:border-blue-500/35 bg-white dark:bg-[#0b1332] text-slate-600 dark:text-cyan-300 hover:border-cyan-400 hover:shadow-[0_0_16px_rgba(56,189,248,0.45)] flex items-center justify-center transition-all z-40"
        >
          {sidebarCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>

        {/* Brand Emblem */}
        <div
          className={`pt-5 pb-4 flex flex-col items-center text-center border-b border-slate-200/80 dark:border-blue-500/10 transition-all ${
            sidebarCollapsed ? 'px-2' : 'px-5'
          }`}
        >
          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 p-[2px] shadow-[0_0_24px_rgba(56,189,248,0.45)]">
            <div className="w-full h-full rounded-full bg-[#070d26] flex items-center justify-center">
              <Globe className="w-5 h-5 text-cyan-300" />
            </div>
          </div>
          {!sidebarCollapsed && (
            <>
              <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap mt-2.5">
                KnowSphere 3D
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 whitespace-nowrap">
                Document Intelligence
              </span>
            </>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto overflow-x-hidden" aria-label="Primary Sidebar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            const btn = (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-label={item.label}
                className={`group relative w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2.5' : 'gap-3 px-3.5'
                } py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white shadow-[0_0_22px_rgba(79,70,229,0.48)] border border-cyan-300/35'
                    : 'text-slate-600 dark:text-slate-300/85 hover:bg-slate-100 dark:hover:bg-blue-500/10 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'text-cyan-200' : 'text-blue-500/80 dark:text-sky-400/80'
                  }`}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );

            return sidebarCollapsed ? (
              <Tooltip key={item.id} label={item.label} side="right">
                <div className="w-full">{btn}</div>
              </Tooltip>
            ) : (
              btn
            );
          })}
        </nav>

        {/* Bottom Animated Holographic 3D Globe */}
        <div className={`mt-auto ${sidebarCollapsed ? 'p-2.5' : 'p-3.5'}`}>
          {sidebarCollapsed ? (
            <Tooltip label="Expand sidebar for 3D Core" side="right">
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Expand sidebar"
                className="w-full h-12 rounded-2xl border border-slate-200 dark:border-blue-500/25 bg-slate-50/80 dark:bg-[#080f29]/90 flex items-center justify-center hover:border-cyan-400/50 transition-colors shadow-[0_0_20px_rgba(56,189,248,0.12)]"
              >
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 animate-spin [animation-duration:9s] flex items-center justify-center">
                  <div className="w-3 h-3 rounded-full bg-[#070b1e]" />
                </div>
              </button>
            </Tooltip>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-blue-500/20 bg-slate-50/80 dark:bg-[#080f29]/90 p-3 text-center relative overflow-hidden shadow-[0_0_28px_rgba(56,189,248,0.1)]">
              <SidebarHologramGlobe3D />
              <div className="text-[11px] font-medium text-slate-700 dark:text-slate-200 leading-snug mt-1">
                Smarter Search.
                <br />
                <span className="text-sky-500 dark:text-cyan-300">Deeper Insights.</span>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-68 max-w-[82vw] bg-white dark:bg-[#070b1e] border-r border-slate-200 dark:border-blue-500/20 flex flex-col z-10"
            >
              <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-blue-500/15">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-violet-600 flex items-center justify-center text-white">
                    <Globe className="w-4 h-4" />
                  </div>
                  <span className="font-display font-bold text-base text-slate-900 dark:text-white">
                    KnowSphere 3D
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-[0_0_18px_rgba(79,70,229,0.45)]'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-blue-500/10'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 relative z-10 transition-[padding] duration-300 ease-out ${
          sidebarCollapsed ? 'lg:pl-[84px]' : 'lg:pl-[248px]'
        }`}
      >
        {/* Top Navigation Bar */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200/80 dark:border-blue-500/15 bg-white/90 dark:bg-[#060a1b]/85 glass-panel flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2.5 rounded-xl border border-slate-300 dark:border-blue-500/25 text-slate-600 dark:text-slate-300 hover:border-cyan-400/50"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <form onSubmit={handleGlobalSearchSubmit} className="relative w-full max-w-md">
              <Search className="w-4 h-4 text-slate-400 dark:text-sky-400/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search documents, facts, entities..."
                className="w-full pl-10 pr-4 py-2 rounded-full border border-slate-300 dark:border-blue-500/25 bg-slate-100/80 dark:bg-[#0b132b]/85 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-400/80 focus:outline-none focus:border-cyan-400/60 focus:shadow-[0_0_16px_rgba(56,189,248,0.2)] transition-all"
              />
            </form>
          </div>

          <div ref={headerActionsRef} className="flex items-center gap-2 sm:gap-3 shrink-0 relative">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setHelpOpen(false);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="p-2 rounded-full border border-slate-300 dark:border-blue-500/20 bg-white dark:bg-[#0b132b]/80 text-slate-600 dark:text-slate-300 hover:border-cyan-400/50 hover:text-cyan-400 transition-colors"
              >
                <Bell className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-blue-500/25 bg-white dark:bg-[#0b132d] p-4 shadow-2xl z-40 space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-blue-500/15">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        Knowledge Base Updates
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-cyan-500 dark:text-cyan-400">
                        {liveSummary?.totals.documents ?? 0} docs
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
                      {latestDoc ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDocId(latestDoc.id);
                            handleNavigate('knowledge-base');
                          }}
                          className="w-full text-left p-2.5 rounded-xl bg-slate-100 dark:bg-blue-500/10 hover:border-cyan-400/40 border border-transparent flex items-start gap-2.5 transition-colors"
                        >
                          <FileText className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="font-medium text-slate-900 dark:text-white truncate">
                              {latestDoc.filename}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                              {latestDoc.fact_count || 0} facts · {latestDoc.entity_count || 0} entities indexed
                            </div>
                          </div>
                        </button>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-blue-500/10 text-slate-500">
                          No documents indexed yet.
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleNavigate('evaluation')}
                        className="w-full text-left p-2.5 rounded-xl bg-slate-100 dark:bg-violet-500/10 hover:border-violet-400/40 border border-transparent flex items-start gap-2.5 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-medium text-slate-900 dark:text-white">
                            {latestAcc !== null && latestAcc !== undefined
                              ? `Evaluation accuracy: ${latestAcc}%`
                              : 'Benchmark evaluation ready'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Open Evaluation Center to inspect results
                          </div>
                        </div>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Help Icon */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setHelpOpen((v) => !v);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                aria-label="Help"
                className="p-2 rounded-full border border-slate-300 dark:border-blue-500/20 bg-white dark:bg-[#0b132b]/80 text-slate-600 dark:text-slate-300 hover:border-cyan-400/50 hover:text-cyan-400 transition-colors"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {helpOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-76 rounded-2xl border border-slate-200 dark:border-blue-500/25 bg-white dark:bg-[#0b132d] p-4 shadow-2xl z-40 space-y-2.5"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      KnowSphere 3D Workflow Guide
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Upload PDF, DOCX, or TXT files, explore Subject–Predicate–Object relationships in 3D, and query
                      documents via deterministic pattern matching and Horn-clause inference.
                    </p>
                    <div className="pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleNavigate('ask')}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-medium hover:bg-blue-500 transition-colors"
                      >
                        Try Question Answering
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Authenticated User Profile Avatar & Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                  setHelpOpen(false);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full border border-slate-300 dark:border-blue-500/25 bg-white dark:bg-[#0b132b]/85 hover:border-cyan-400/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserAvatar user={user} size="sm" />
                <span className="hidden sm:inline text-xs font-medium text-slate-800 dark:text-slate-100 max-w-[140px] truncate">
                  {user.full_name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-blue-500/25 bg-white dark:bg-[#0b132d] p-2 shadow-2xl z-40 text-xs"
                  >
                    <div className="px-3 py-2.5 border-b border-slate-200 dark:border-blue-500/15 flex items-center gap-2.5">
                      <UserAvatar user={user} size="md" />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {user.full_name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {user.email}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-blue-500/15 mt-1 transition-colors"
                    >
                      {theme === 'dark' ? (
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 text-indigo-400" />
                      )}
                      <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} Theme</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onReturnToLanding();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-blue-500/15 transition-colors cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5 text-sky-400" />
                      <span>Landing Page</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNavigate('settings')}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-blue-500/15 transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Account &amp; Workspace Settings</span>
                    </button>

                    <div className="my-1 border-t border-slate-200 dark:border-blue-500/15" />

                    <button
                      type="button"
                      disabled={signingOut}
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors font-medium cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1520px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeModule}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeModule === 'dashboard' && (
                <DashboardModule
                  onNavigate={handleNavigate}
                  onSelectDocumentForAsk={(docId) => setSelectedDocId(docId)}
                />
              )}
              {activeModule === 'upload' && (
                <DocumentUploadModule
                  onUploadComplete={(docId) => {
                    setSelectedDocId(docId);
                    handleNavigate('knowledge-base');
                  }}
                />
              )}
              {activeModule === 'knowledge-base' && (
                <KnowledgeBaseModule
                  initialDocumentId={selectedDocId}
                  initialSearch={globalSearch}
                  onAskEntity={(entityName) => {
                    setGlobalSearch(entityName);
                    handleNavigate('ask');
                  }}
                />
              )}
              {activeModule === 'ask' && <AskDocumentModule initialDocumentId={selectedDocId} />}
              {activeModule === 'reasoning' && <ReasoningEngineModule />}
              {activeModule === 'evaluation' && <EvaluationCenterModule />}
              {activeModule === 'history' && (
                <DocumentHistoryModule
                  onNavigate={handleNavigate}
                  onSelectDocument={(docId) => setSelectedDocId(docId)}
                />
              )}
              {activeModule === 'settings' && <SettingsModule theme={theme} onToggleTheme={setTheme} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

function hasAuthDeepLink(): boolean {
  try {
    const authParam = new URLSearchParams(window.location.search).get('auth');
    return ['verify', 'reset', 'register', 'forgot', 'login'].includes(authParam || '');
  } catch {
    return false;
  }
}

function AuthenticatedAppRouter() {
  const { user, loading } = useAuth();
  const [showLanding, setShowLanding] = useState<boolean>(() => !hasAuthDeepLink());
  const [requestedAuthView, setRequestedAuthView] = useState<AuthViewMode>('login');

  const handleGetStarted = (mode: AuthViewMode = 'login') => {
    setRequestedAuthView(mode);
    setShowLanding(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReturnToLanding = () => {
    setShowLanding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (showLanding) {
    return <LandingPage onGetStarted={handleGetStarted} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050816] text-slate-100 flex flex-col items-center justify-center gap-4">
        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 p-[2px] shadow-[0_0_28px_rgba(56,189,248,0.45)]">
          <div className="w-full h-full rounded-full bg-[#070d26] flex items-center justify-center">
            <Globe className="w-6 h-6 text-cyan-300" />
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
          <span>Restoring your KnowSphere 3D session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPortal
        initialView={requestedAuthView}
        onBackToHome={handleReturnToLanding}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
    >
      <AppShell user={user} onReturnToLanding={handleReturnToLanding} />
    </motion.div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <PortalTransitionProvider>
          <AuthenticatedAppRouter />
        </PortalTransitionProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
