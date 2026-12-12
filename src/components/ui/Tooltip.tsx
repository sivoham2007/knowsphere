import React, { useState } from 'react';

export function Tooltip({
  label,
  children,
  side = 'right',
}: {
  label: string;
  children: React.ReactNode;
  side?: 'right' | 'top' | 'bottom';
}) {
  const [open, setOpen] = useState(false);

  const posClass =
    side === 'right'
      ? 'left-full ml-2.5 top-1/2 -translate-y-1/2'
      : side === 'top'
        ? 'bottom-full mb-2 left-1/2 -translate-x-1/2'
        : 'top-full mt-2 left-1/2 -translate-x-1/2';

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && label && (
        <div
          role="tooltip"
          className={`pointer-events-none absolute ${posClass} z-50 px-2.5 py-1 rounded-lg border border-cyan-400/35 bg-[#09122e] text-[11px] font-medium text-cyan-100 whitespace-nowrap shadow-[0_8px_20px_rgba(2,6,23,0.65)]`}
        >
          {label}
        </div>
      )}
    </div>
  );
}
