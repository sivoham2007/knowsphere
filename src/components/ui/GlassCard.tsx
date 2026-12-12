import React from 'react';

export function GlassCard({
  children,
  className = '',
  hoverable = false,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-slate-200/90 dark:border-blue-500/20 bg-white/90 dark:bg-[#0a122c]/85 glass-panel shadow-[0_8px_28px_-10px_rgba(15,23,42,0.12)] dark:shadow-[0_12px_34px_-12px_rgba(2,6,23,0.75),0_0_24px_-8px_rgba(56,189,248,0.12)] ${
        hoverable
          ? 'transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/50 hover:shadow-[0_12px_32px_-8px_rgba(56,189,248,0.2)]'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}
