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
          className="block text-xs font-medium text-[#999999] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="absolute left-3 text-[#777777] pointer-events-none">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          className={`w-full rounded-lg bg-[#0B0B0B] border ${
            error ? 'border-red-500' : 'border-[#292929] focus:border-[#525252]'
          } py-2 ${leftIcon ? 'pl-9' : 'pl-3'} ${
            rightSlot ? 'pr-9' : 'pr-3'
          } text-sm text-[#F5F5F5] placeholder:text-[#666666] outline-none transition-colors ${className}`}
          {...props}
        />
        {rightSlot && <div className="absolute right-2.5 flex items-center">{rightSlot}</div>}
      </div>
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}
