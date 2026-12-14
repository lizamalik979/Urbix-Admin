'use client';

import React, { type ReactNode } from 'react';
import type { VariantStatus } from '../../types/variant';
import { VARIANT_STATUSES } from '../../lib/variants/model';

/**
 * Small form building blocks for the variant editor. Every control gets a real <label>, and an error is
 * linked to its input with aria-describedby.
 */

const describedBy = (id: string, error?: string, hint?: ReactNode) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

export function FieldMessage({ id, error, hint }: { id: string; error?: string; hint?: ReactNode }) {
  if (error) {
    return (
      <p id={`${id}-error`} className="form-error mt-1">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={`${id}-hint`} className="form-hint mt-1">
        {hint}
      </p>
    );
  }
  return null;
}

export interface TextFieldProps {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: ReactNode;
  /** "number" fields keep their value as text; validation (lib/variants/validation.ts) checks them. */
  type?: 'text' | 'number';
  integer?: boolean;
  placeholder?: string;
  /** Shown inside the field on the left, e.g. "₹". */
  prefix?: string;
  /** Shown inside the field on the right, e.g. "g". */
  suffix?: string;
  maxLength?: number;
  readOnly?: boolean;
  required?: boolean;
  list?: string;
  className?: string;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  type = 'text',
  integer = false,
  placeholder,
  prefix,
  suffix,
  maxLength,
  readOnly,
  required,
  list,
  className = '',
}: TextFieldProps) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="block text-xs font-medium text-ink-muted mb-1">
        {label}
        {required && <span className="text-status-danger"> *</span>}
      </label>
      <div className="relative flex items-center">
        {prefix && <span className="absolute left-3.5 text-sm text-ink-muted pointer-events-none">{prefix}</span>}
        <input
          id={id}
          type={type}
          inputMode={type === 'number' ? (integer ? 'numeric' : 'decimal') : undefined}
          step={type === 'number' ? (integer ? '1' : 'any') : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          readOnly={readOnly}
          list={list}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={`form-input form-input-sm text-sm ${prefix ? 'pl-8' : 'px-3.5'} ${suffix ? 'pr-12' : ''} ${
            readOnly ? 'bg-canvas-muted text-ink-muted cursor-default' : ''
          } ${error ? 'form-input-error' : ''}`}
        />
        {suffix && <span className="absolute right-3.5 text-xs text-ink-muted pointer-events-none">{suffix}</span>}
      </div>
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}

export interface SelectFieldProps {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
}

export function SelectField({ id, label, value, onChange, options, placeholder, error, hint, required, className = '' }: SelectFieldProps) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="block text-xs font-medium text-ink-muted mb-1">
        {label}
        {required && <span className="text-status-danger"> *</span>}
      </label>
      <div className="relative flex items-center">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={`form-input form-input-sm text-sm pl-3.5 pr-9 appearance-none cursor-pointer ${error ? 'form-input-error' : ''}`}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <svg aria-hidden className="absolute right-3.5 w-4 h-4 text-ink-muted pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M19 9l-7 7-7-7" />
        </svg>
      </div>
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}

export interface ToggleProps {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/** An on/off switch: a real checkbox (role="switch") with its label. */
export function Toggle({ id, label, description, checked, onChange, disabled, className = '' }: ToggleProps) {
  return (
    <label
      htmlFor={id}
      className={`relative flex items-center justify-between gap-3 rounded-lg border border-border bg-canvas px-3.5 py-2.5 ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:border-border-subtle'
      } ${className}`}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="block text-xs text-ink-muted mt-0.5">{description}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative shrink-0 w-10 h-6 rounded-full bg-neutral-300 dark:bg-neutral-700 transition-colors peer-checked:bg-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/30 after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:shadow-toggle after:transition-transform peer-checked:after:translate-x-4"
      />
    </label>
  );
}

/** Active / Draft / Hidden as a segmented control built from real radio buttons. */
export function StatusControl({
  id,
  value,
  onChange,
  error,
}: {
  id: string;
  value: VariantStatus;
  onChange: (status: VariantStatus) => void;
  error?: string;
}) {
  return (
    <fieldset className="min-w-0" aria-describedby={error ? `${id}-error` : `${id}-hint`}>
      <legend className="block text-xs font-medium text-ink-muted mb-1">Status</legend>
      <div className="segmented w-full">
        {VARIANT_STATUSES.map((s) => (
          <label
            key={s.value}
            htmlFor={`${id}-${s.value}`}
            className={`segmented-item px-3 py-1.5 text-[13px] has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/30 ${
              value === s.value ? 'segmented-item-active' : 'text-ink-muted'
            }`}
          >
            <input
              id={`${id}-${s.value}`}
              type="radio"
              name={id}
              value={s.value}
              checked={value === s.value}
              onChange={() => onChange(s.value)}
              className="sr-only"
            />
            {s.label}
          </label>
        ))}
      </div>
      <FieldMessage
        id={id}
        error={error}
        hint={value === 'active' ? 'Sold on the storefront.' : value === 'draft' ? 'Work in progress; may be incomplete.' : 'Kept, but not sold.'}
      />
    </fieldset>
  );
}

/** "₹1,250" */
export const formatMoney = (amount: number, currency: string) =>
  `${currency}${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
