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
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#F5F5F5] text-[#050505] hover:bg-white border border-[#F5F5F5]',
    cyan: 'bg-[#F5F5F5] text-[#050505] hover:bg-white border border-[#F5F5F5]',
    secondary:
      'bg-[#151515] text-[#F5F5F5] border border-[#292929] hover:border-[#404040] hover:bg-[#1B1B1B]',
    ghost: 'bg-transparent text-[#999999] hover:bg-[#151515] hover:text-[#F5F5F5] border border-transparent',
    danger:
      'bg-[#151515] text-red-400 border border-[#292929] hover:border-red-500/50 hover:bg-red-500/10',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-xs sm:text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}
