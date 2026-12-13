import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export function Input({
  label,
  error,
  leftIcon,
  rightSlot,
  className = '',
  id,
  ...props
}: InputProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="absolute left-3.5 text-[#64748B] dark:text-slate-400 pointer-events-none">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          className={`w-full rounded-xl bg-white dark:bg-[#17152D] border ${
            error
              ? 'border-rose-500 focus:ring-rose-500/30'
              : 'border-purple-200/80 dark:border-purple-500/30 focus:border-[#8B5CF6] focus:ring-[#8B5CF6]/20'
          } py-2.5 ${leftIcon ? 'pl-10' : 'pl-3.5'} ${
            rightSlot ? 'pr-10' : 'pr-3.5'
          } text-sm text-[#17152D] dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-4 transition-all ${className}`}
          {...props}
        />
        {rightSlot && <div className="absolute right-3 flex items-center">{rightSlot}</div>}
      </div>
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
}
