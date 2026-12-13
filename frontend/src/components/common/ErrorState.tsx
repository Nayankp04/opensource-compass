import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-950/25 p-6 text-center max-w-lg mx-auto my-6">
      <div className="w-11 h-11 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto mb-3">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h4 className="text-base font-bold text-[#17152D] dark:text-white">{title}</h4>
      <p className="text-sm text-[#64748B] dark:text-slate-300 mt-1">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry} icon={<RefreshCw className="w-4 h-4" />}>
            Try Again
          </Button>
        </div>
      )}
    </div>
  );
}
