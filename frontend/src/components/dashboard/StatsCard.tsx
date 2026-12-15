import React from 'react';

export function StatsCard({
  label,
  value,
  displayValue,
  icon,
  hint,
}: {
  label: string;
  value: number;
  displayValue?: string;
  icon: React.ReactNode;
  accent?: 'purple' | 'cyan' | 'green' | 'blue' | 'silver' | 'white' | 'muted';
  hint?: string;
  ringPercent?: number;
}) {
  return (
    <div className="rounded-lg bg-[#151515] border border-[#292929] p-4 flex flex-col justify-between gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#999999]">{label}</span>
        <span className="text-[#777777]">{icon}</span>
      </div>
      <div>
        <p className="text-2xl font-medium tracking-tight text-[#F5F5F5]">
          {displayValue ?? value.toLocaleString()}
        </p>
        {hint && <p className="text-[11px] text-[#777777] mt-1 truncate">{hint}</p>}
      </div>
    </div>
  );
}
