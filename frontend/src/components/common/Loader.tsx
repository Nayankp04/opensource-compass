import { Loader2 } from 'lucide-react';

export function Loader({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3" role="status" aria-live="polite">
      <Loader2 className="w-6 h-6 text-[#F5F5F5] animate-spin" />
      <span className="text-xs font-medium text-[#999999]">{label}</span>
    </div>
  );
}

export function FullPageLoadingScreen({
  title = 'Preparing your workspace',
  subtitle = 'Connecting to OpenSource Compass & verifying your GitHub session...',
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 bg-[#050505] bg-dot-grid text-[#F5F5F5]"
      role="status"
      aria-live="polite"
    >
      <div className="rounded-xl border border-[#292929] bg-[#111111] max-w-md w-full p-7 text-center space-y-4">
        <div className="mx-auto w-10 h-10 rounded-lg border border-[#292929] bg-[#151515] flex items-center justify-center">
          <Loader2 className="w-5 h-5 text-[#F5F5F5] animate-spin" />
        </div>

        <div className="space-y-1">
          <h2 className="text-sm font-medium text-[#F5F5F5]">{title}</h2>
          <p className="text-xs text-[#999999] leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="w-full h-1 rounded-full bg-[#1C1C1C] overflow-hidden">
          <div className="h-full w-2/3 rounded-full bg-[#CCCCCC] animate-pulse" />
        </div>
      </div>
    </div>
  );
}
