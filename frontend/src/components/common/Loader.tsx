export function Loader({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3" role="status" aria-live="polite">
      <div className="relative w-12 h-12">
        <div className="absolute inset-0 rounded-full border-2 border-purple-200 dark:border-purple-800" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#7C3AED] border-r-[#22D3EE] animate-spin" />
      </div>
      <span className="text-sm font-semibold text-[#09090B] dark:text-slate-300">{label}</span>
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
      className="relative min-h-screen flex items-center justify-center px-4 overflow-hidden"
      role="status"
      aria-live="polite"
    >
      <div className="glass-card rounded-3xl max-w-md w-full p-8 text-center space-y-5 relative z-10">
        <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#7C3AED]/30 to-[#22D3EE]/35 blur-xl animate-pulse" />
          <img
            src="/images/compass-3d.jpg"
            alt="OpenSource Compass 3D emblem"
            className="relative w-24 h-24 rounded-3xl object-cover shadow-lg border border-white/80 animate-float-slow"
          />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-extrabold text-[#09090B] dark:text-white">{title}</h2>
          <p className="text-xs font-medium text-[#09090B] dark:text-slate-300 leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="w-full h-1.5 rounded-full bg-purple-100 dark:bg-white/10 overflow-hidden">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#22D3EE] animate-pulse" />
        </div>
      </div>
    </div>
  );
}
