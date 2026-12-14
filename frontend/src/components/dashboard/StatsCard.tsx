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
      badge: 'bg-[#F07D24]/20 text-[#FFB347]',
      edge: 'bg-[#FFB347]',
      ring: '#FFB347',
    },
    cyan: {
      badge: 'bg-[#38BDF8]/18 text-[#7DD3FC]',
      edge: 'bg-[#38BDF8]',
      ring: '#38BDF8',
    },
    green: {
      badge: 'bg-emerald-500/18 text-emerald-300',
      edge: 'bg-[#34D399]',
      ring: '#34D399',
    },
    blue: {
      badge: 'bg-[#D9BC85]/20 text-[#D9BC85]',
      edge: 'bg-[#D9BC85]',
      ring: '#D9BC85',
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
