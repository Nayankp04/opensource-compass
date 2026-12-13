export function GradientOrb({
  className = '',
  variant = 'purple',
}: {
  className?: string;
  variant?: 'purple' | 'cyan';
}) {
  const gradient =
    variant === 'purple'
      ? 'bg-gradient-to-br from-[#8B5CF6]/30 via-[#6D5DFB]/20 to-transparent'
      : 'bg-gradient-to-tr from-[#22D3EE]/25 via-[#3B82F6]/15 to-transparent';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none rounded-full blur-3xl animate-pulse-glow ${gradient} ${className}`}
    />
  );
}
