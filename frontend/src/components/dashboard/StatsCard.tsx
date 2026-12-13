import React from 'react';
import { AnimatedCounter } from '../animations/AnimatedCounter';
import { MiniRing } from '../animations/MiniRing';
import { TiltCard } from '../animations/TiltCard';

export function StatsCard({
  label,
  value,
  displayValue,
  icon,
  accent = 'purple',
  hint,
  ringPercent,
}: {
  label: string;
  value: number;
  displayValue?: string;
  icon: React.ReactNode;
  accent?: 'purple' | 'cyan' | 'green' | 'blue';
  hint?: string;
  ringPercent?: number;
}) {
  const accentMap = {
    purple: {
      badge: 'bg-[#EDE9FE] text-[#6D28D9] dark:bg-[#8B5CF6]/20 dark:text-purple-300',
      edge: 'bg-[#6D28D9]',
      ring: '#6D28D9',
    },
    cyan: {
      badge: 'bg-[#E0F7FA] text-[#0891B2] dark:bg-[#22D3EE]/20 dark:text-[#22D3EE]',
      edge: 'bg-[#22D3EE]',
      ring: '#22D3EE',
    },
    green: {
      badge: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
      edge: 'bg-[#22C55E]',
      ring: '#22C55E',
    },
    blue: {
      badge: 'bg-blue-50 text-[#3B82F6] dark:bg-blue-500/20 dark:text-blue-300',
      edge: 'bg-[#3B82F6]',
      ring: '#3B82F6',
    },
  }[accent];

  return (
    <TiltCard intensity={4}>
      <div className="glass-card rounded-3xl p-5 relative overflow-hidden h-full flex flex-col justify-between gap-3">
        {/* Subtle colored right-edge tab accent (matching uploaded Image 2) */}
        <span
          className={`absolute right-0 top-6 bottom-6 w-1.5 rounded-l-full ${accentMap.edge}`}
        />

        <div className="flex items-start justify-between gap-2 pr-2">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${accentMap.badge}`}>
            {icon}
          </div>

          {typeof ringPercent === 'number' && (
            <MiniRing percent={ringPercent} color={accentMap.ring} size={42} />
          )}
        </div>

        <div className="pr-2 relative z-10">
          <p className="text-xs font-bold text-[#09090B] dark:text-slate-300">
            {label}
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold mt-0.5 text-[#09090B] dark:text-white tracking-tight">
            {displayValue ?? <AnimatedCounter value={value} />}
          </p>
          {hint && (
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-1 truncate">
              {hint}
            </p>
          )}
        </div>
        {/* Delicate bottom wave curve matching uploaded dashboard image */}
        <svg
          viewBox="0 0 220 26"
          className="w-full h-5 opacity-45 pointer-events-none -mb-2"
          preserveAspectRatio="none"
        >
          <path
            d="M0 18 Q 55 4, 110 16 T 220 12"
            fill="none"
            stroke={accentMap.ring}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </TiltCard>
  );
}
