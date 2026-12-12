import { Check, Circle } from 'lucide-react';

export interface PasswordCriteria {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  barColor: string;
  textColor: string;
  criteria: PasswordCriteria;
  isStrong: boolean;
} {
  const criteria: PasswordCriteria = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
  };

  const metCount = Object.values(criteria).filter(Boolean).length;
  const isStrong = metCount === 5;

  if (!password) {
    return {
      score: 0,
      label: 'Empty',
      barColor: 'bg-slate-700',
      textColor: 'text-slate-400',
      criteria,
      isStrong: false,
    };
  }
  if (metCount <= 2) {
    return {
      score: 1,
      label: 'Weak',
      barColor: 'bg-rose-500',
      textColor: 'text-rose-400',
      criteria,
      isStrong: false,
    };
  }
  if (metCount === 3) {
    return {
      score: 2,
      label: 'Fair',
      barColor: 'bg-amber-500',
      textColor: 'text-amber-400',
      criteria,
      isStrong: false,
    };
  }
  if (metCount === 4) {
    return {
      score: 3,
      label: 'Good',
      barColor: 'bg-cyan-400',
      textColor: 'text-cyan-400',
      criteria,
      isStrong: false,
    };
  }
  return {
    score: 4,
    label: 'Strong',
    barColor: 'bg-emerald-400',
    textColor: 'text-emerald-400',
    criteria,
    isStrong: true,
  };
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  const result = evaluatePasswordStrength(password);
  if (!password) return null;

  const checks = [
    { label: '8+ characters', met: result.criteria.minLength },
    { label: 'Uppercase letter', met: result.criteria.hasUpper },
    { label: 'Lowercase letter', met: result.criteria.hasLower },
    { label: 'Number (0-9)', met: result.criteria.hasNumber },
    { label: 'Special symbol', met: result.criteria.hasSpecial },
  ];

  return (
    <div className="mt-2.5 p-3 rounded-xl border border-blue-500/20 bg-[#0b132b]/80 space-y-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400">Password strength</span>
        <span className={`font-semibold font-mono tabular-nums ${result.textColor}`}>
          {result.label}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors duration-200 ${
              result.score >= step ? result.barColor : 'bg-slate-800'
            }`}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        {checks.map((item) => (
          <div
            key={item.label}
            className={`flex items-center gap-1.5 transition-colors ${
              item.met ? 'text-emerald-300' : 'text-slate-400'
            }`}
          >
            {item.met ? (
              <Check className="w-3 h-3 text-emerald-400 shrink-0" />
            ) : (
              <Circle className="w-2.5 h-2.5 text-slate-600 shrink-0" />
            )}
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
