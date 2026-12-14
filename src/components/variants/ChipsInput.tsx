'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { FieldMessage } from './fields';

export interface ChipsInputProps {
  id: string;
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  max?: number;
}

/** A list of short texts as chips: type and press Enter (or comma) to add, × to remove. */
export default function ChipsInput({ id, label, values, onChange, placeholder, error, hint, max }: ChipsInputProps) {
  const [draft, setDraft] = useState('');
  const full = max !== undefined && values.length >= max;

  const commit = () => {
    const value = draft.trim();
    if (!value || full) return;
    if (!values.some((v) => v.toLowerCase() === value.toLowerCase())) onChange([...values, value]);
    setDraft('');
  };

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-medium text-ink-muted mb-1">
        {label}
      </label>
      <div
        className={`flex flex-wrap items-center gap-1.5 p-2 bg-canvas border rounded-lg min-h-11 focus-within:border-primary transition ${
          error ? 'border-status-danger' : 'border-border'
        }`}
      >
        {values.map((value, i) => (
          <span key={`${value}-${i}`} className="badge badge-neutral text-ink max-w-full">
            <span className="truncate">{value}</span>
            <button
              type="button"
              onClick={() => onChange(values.filter((_, j) => j !== i))}
              aria-label={`Remove ${value}`}
              className="text-ink-faint hover:text-status-danger cursor-pointer"
            >
              <X className="w-3 h-3" aria-hidden />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          value={draft}
          disabled={full}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              commit();
            } else if (e.key === 'Backspace' && !draft && values.length > 0) {
              onChange(values.slice(0, -1));
            }
          }}
          onBlur={commit}
          maxLength={120}
          placeholder={full ? `Up to ${max}` : values.length === 0 ? placeholder : 'Add another…'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className="flex-1 min-w-[140px] h-auto text-sm py-1 px-1.5 border-0 bg-transparent outline-none focus:shadow-none"
        />
      </div>
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}
