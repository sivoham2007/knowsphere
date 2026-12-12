export function HeroSentinelVisual() {
  return (
    <svg
      viewBox="0 0 180 150"
      className="w-36 h-32 shrink-0 drop-shadow-[0_0_24px_rgba(56,189,248,0.35)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="botBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="55%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="visorGlow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e1b4b" />
        </linearGradient>
        <linearGradient id="chestCore" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
      </defs>

      {/* Ambient radial halo */}
      <circle cx="110" cy="78" r="56" fill="rgba(56,189,248,0.12)" />
      <circle cx="110" cy="78" r="42" fill="rgba(139,92,246,0.14)" />

      {/* Extended welcoming left arm */}
      <path
        d="M72 95 C55 96, 40 90, 26 78"
        stroke="url(#botBody)"
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="24" cy="76" r="7" fill="#cbd5e1" stroke="#38bdf8" strokeWidth="1.5" />

      {/* Right arm */}
      <path
        d="M144 96 C155 104, 158 118, 154 128"
        stroke="url(#botBody)"
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
      />

      {/* Torso */}
      <rect x="78" y="84" width="60" height="54" rx="22" fill="url(#botBody)" stroke="rgba(148,163,184,0.45)" />
      <circle cx="108" cy="110" r="10" fill="url(#chestCore)" />
      <circle cx="108" cy="110" r="5" fill="#e0f2fe" />

      {/* Head */}
      <rect x="70" y="20" width="76" height="58" rx="26" fill="url(#botBody)" stroke="rgba(186,230,253,0.6)" strokeWidth="1.5" />
      {/* Side ear pods */}
      <rect x="62" y="39" width="10" height="22" rx="5" fill="#38bdf8" />
      <rect x="144" y="39" width="10" height="22" rx="5" fill="#8b5cf6" />

      {/* Dark Glass Visor */}
      <rect x="80" y="30" width="56" height="36" rx="16" fill="url(#visorGlow)" stroke="#38bdf8" strokeWidth="1.5" />
      {/* Glowing cyan eyes */}
      <circle cx="96" cy="48" r="5.5" fill="#38bdf8" />
      <circle cx="120" cy="48" r="5.5" fill="#38bdf8" />
      <circle cx="94" cy="46" r="1.8" fill="#ffffff" />
      <circle cx="118" cy="46" r="1.8" fill="#ffffff" />
    </svg>
  );
}
