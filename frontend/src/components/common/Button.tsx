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
    'inline-flex items-center justify-center gap-2 font-semibold rounded-full transition-all duration-200 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.98] hover:-translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6D28D9]';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-gradient-to-r from-[#8B5CF6] via-[#6D5DFB] to-[#6D28D9] text-white shadow-lg shadow-[#6D28D9]/25 hover:shadow-[#8B5CF6]/40 hover:brightness-105',
    cyan: 'bg-gradient-to-r from-[#22D3EE] to-[#3B82F6] text-[#09090B] shadow-lg shadow-[#22D3EE]/30 hover:brightness-105',
    secondary:
      'bg-white/55 dark:bg-transparent backdrop-blur-md text-[#09090B] dark:text-slate-100 border border-[#6D28D9]/25 dark:border-white/25 hover:bg-white/85 dark:hover:bg-white/10 hover:border-[#8B5CF6]',
    ghost:
      'bg-transparent text-[#09090B] dark:text-slate-300 hover:bg-purple-200/50 dark:hover:bg-white/10 hover:text-[#09090B] dark:hover:text-white',
    danger:
      'bg-rose-500/12 text-rose-700 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500 hover:text-white',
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
