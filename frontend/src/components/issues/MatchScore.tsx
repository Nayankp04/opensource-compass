export function MatchScore({ score }: { score: number; size?: number }) {
  const dotColor =
    score >= 70 ? 'bg-emerald-500' : score >= 45 ? 'bg-amber-400' : 'bg-[#777777]';

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0 px-2 py-1 rounded bg-[#111111] border border-[#292929] text-xs font-medium text-[#F5F5F5]">
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      {score}%
    </span>
  );
}
