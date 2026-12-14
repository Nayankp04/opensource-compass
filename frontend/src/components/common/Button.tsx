import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'cyan';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-bold rounded-full transition-all duration-200 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.98] hover:-translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB347]';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08] shadow-[0_10px_28px_-6px_rgba(240,125,36,0.45)] hover:brightness-110',
    cyan:
      'bg-gradient-to-r from-[#38BDF8] to-[#7DD3FC] text-[#120C08] shadow-lg shadow-sky-500/25 hover:brightness-105',
    secondary:
      'bg-[#F4EFE8]/10 backdrop-blur-md text-[#F4EFE8] border border-[#F4EFE8]/20 hover:bg-[#F4EFE8]/18 hover:border-[#FFB347]/50',
    ghost:
      'bg-transparent text-[#C7B9AC] hover:bg-[#F4EFE8]/10 hover:text-[#F4EFE8]',
    danger:
      'bg-rose-500/15 text-rose-300 border border-rose-500/35 hover:bg-rose-500 hover:text-white',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-4 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3.5 text-base',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}
