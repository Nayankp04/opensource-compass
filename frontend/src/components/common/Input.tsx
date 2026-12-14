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
          className="block text-xs font-semibold uppercase tracking-wider text-[#D9BC85] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="absolute left-3.5 text-[#B8ABA0] pointer-events-none">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          className={`w-full rounded-xl bg-[#120C08]/85 border ${
            error
              ? 'border-rose-500 focus:ring-rose-500/30'
              : 'border-[#F4EFE8]/15 focus:border-[#FFB347] focus:ring-[#FFB347]/20'
          } py-2.5 ${leftIcon ? 'pl-10' : 'pl-3.5'} ${
            rightSlot ? 'pr-10' : 'pr-3.5'
          } text-sm text-[#F4EFE8] placeholder:text-[#B8ABA0]/60 outline-none focus:ring-4 transition-all ${className}`}
          {...props}
        />
        {rightSlot && <div className="absolute right-3 flex items-center">{rightSlot}</div>}
      </div>
      {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
    </div>
  );
}
