export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-purple-200/60 dark:bg-purple-900/35 ${className}`}
    />
  );
}

export function CardSkeleton() {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#1B1D3B] border border-purple-100 dark:border-purple-500/20 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
      <div className="flex gap-2 pt-2">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
    </div>
  );
}
