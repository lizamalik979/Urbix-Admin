'use client';

import React, { forwardRef, type ReactNode, type SelectHTMLAttributes } from 'react';

export interface SelectOption {
  value: string | number;
  label: ReactNode;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options?: SelectOption[];
  error?: ReactNode;
  hint?: ReactNode;
  containerClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    label,
    options = [],
    error,
    hint,
    required = false,
    className = '',
    containerClassName = '',
    id,
    children,
    value,
    onChange,
    ...props
  },
  ref
) {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`w-full flex flex-col gap-1.5 ${containerClassName}`}>
      {label && (
        <label
          htmlFor={selectId}
          className="form-label flex items-center justify-between"
        >
          <span>
            {label}
            {required && <span className="text-status-danger ml-1">*</span>}
          </span>
        </label>
      )}

      <div className="relative flex items-center">
        <select
          ref={ref}
          id={selectId}
          value={value}
          onChange={onChange}
          required={required}
          className={`form-input appearance-none pr-9 cursor-pointer ${
            error ? 'form-input-error' : ''
          } ${className}`}
          {...props}
        >
          {children ||
            options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))}
        </select>

        {/* Clean Caret Icon */}
        <span className="absolute right-3 pointer-events-none text-neutral-400 dark:text-neutral-500">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </div>

      {error && <p className="text-xs text-status-danger dark:text-rose-400">{error}</p>}
      {hint && !error && <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{hint}</p>}
    </div>
  );
});

export default Select;
