'use client';

import React, { useEffect, useState } from 'react';
import type { VariantAttribute } from '../../types/variant';
import { FieldMessage } from './fields';

/**
 * One option of the variant (e.g. Weight): pick one of the attribute's values from the suggestions, or type a
 * new one, which is added to the attribute. The value is applied when the field loses focus or on Enter, so
 * half-typed text ("2", "25"…) doesn't end up in the attribute's values.
 */
export default function OptionField({
  id,
  attribute,
  value,
  usedElsewhere,
  required,
  onCommit,
  error,
}: {
  id: string;
  attribute: VariantAttribute;
  value: string;
  /** This option's value on the other variants. */
  usedElsewhere: string[];
  required: boolean;
  onCommit: (value: string) => void;
  error?: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const name = attribute.name.trim();
  const listId = `${id}-options`;
  const taken = new Set(usedElsewhere.map((v) => v.toLowerCase()).filter(Boolean));
  // Values no other variant uses come first: they're the ones this variant can take
  const free = attribute.values.filter((v) => !taken.has(v.trim().toLowerCase()));
  const commit = () => {
    if (draft.trim() !== value) onCommit(draft);
  };
  const hint = free.length > 0 ? `Pick one, or type a new ${name.toLowerCase()}.` : `Type a new ${name.toLowerCase()}, e.g. 250 g.`;

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-medium text-ink-muted mb-1">
        {name}
        {required && <span className="text-status-danger"> *</span>}
      </label>
      <input
        id={id}
        type="text"
        list={listId}
        value={draft}
        maxLength={60}
        autoComplete="off"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') setDraft(value);
        }}
        placeholder={free[0] ? `e.g. ${free[0]}` : `Type a ${name.toLowerCase()}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        className={`form-input form-input-sm text-sm px-3.5 ${error ? 'form-input-error' : ''}`}
      />
      <datalist id={listId}>
        {[...free, ...attribute.values.filter((v) => !free.includes(v))].map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <FieldMessage id={id} error={error} hint={hint} />
    </div>
  );
}
