import React from 'react';
import { LucideIcon } from 'lucide-react';

export function PageHeader({
  icon: Icon,
  iconGradient = 'from-cyan-400 via-blue-500 to-violet-600',
  title,
  accent,
  subtitle,
  actions,
}: {
  icon: LucideIcon;
  iconGradient?: string;
  title: string;
  accent?: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-blue-500/20 bg-white/90 dark:bg-[#0a122c]/85 glass-panel p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-[0_8px_28px_-10px_rgba(15,23,42,0.12)] dark:shadow-[0_12px_34px_-12px_rgba(2,6,23,0.75),0_0_28px_-8px_rgba(56,189,248,0.14)]">
      <div className="flex items-center gap-4 min-w-0">
        <div
          className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${iconGradient} flex items-center justify-center text-white shadow-[0_0_24px_rgba(56,189,248,0.4)] shrink-0`}
        >
          <Icon className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
            {title}{' '}
            {accent && (
              <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-violet-400 bg-clip-text text-transparent">
                {accent}
              </span>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
            {subtitle}
          </p>
        </div>
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}
