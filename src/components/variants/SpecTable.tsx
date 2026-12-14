'use client';

import React from 'react';
import { ArrowDown, ArrowUp, ListPlus, Plus, Trash2 } from 'lucide-react';
import type { SpecRow } from '../../types/variant';
import { createSpecRow } from '../../lib/variants/model';
import { SPEC_VALUE_SUGGESTIONS } from '../../lib/variants/categoryConfig';
import { FieldMessage } from './fields';

export interface SpecTableProps {
  id: string;
  rows: SpecRow[];
  onChange: (rows: SpecRow[]) => void;
  /** Keys "Use category template" adds (existing keys are kept). */
  templateKeys: string[];
  categoryName: string;
  error?: string;
}

/** Ordered key–value rows: add, remove, reorder, and prefill keys from the category template. */
export default function SpecTable({ id, rows, onChange, templateKeys, categoryName, error }: SpecTableProps) {
  const update = (rowId: string, patch: Partial<SpecRow>) => onChange(rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)));
  const move = (index: number, to: number) => {
    if (to < 0 || to >= rows.length) return;
    const next = [...rows];
    const [row] = next.splice(index, 1);
    next.splice(to, 0, row);
    onChange(next);
  };
  const have = new Set(rows.map((r) => r.key.trim().toLowerCase()));
  const missing = templateKeys.filter((k) => !have.has(k.toLowerCase()));

  const useTemplate = () => {
    // Fill blank rows first, then add the rest
    const queue = [...missing];
    const filled = rows.map((r) => (!r.key.trim() && !r.value.trim() && queue.length > 0 ? { ...r, key: queue.shift()! } : r));
    onChange([...filled, ...queue.map((k) => createSpecRow(k))]);
  };

  return (
    <div>
      {rows.length > 0 && (
        <div className="space-y-2" role="list" aria-label="Specifications">
          <div className="hidden sm:grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">
            <span>Name</span>
            <span>Value</span>
            <span className="w-[100px]" />
          </div>
          {rows.map((row, i) => {
            const rowId = `${id}-${row.id}`;
            const suggestions = SPEC_VALUE_SUGGESTIONS[row.key.trim()];
            return (
              <div key={row.id} role="listitem" className="grid grid-cols-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2 items-center">
                <div>
                  <label htmlFor={`${rowId}-key`} className="sr-only">
                    Specification {i + 1} name
                  </label>
                  <input
                    id={`${rowId}-key`}
                    type="text"
                    value={row.key}
                    maxLength={60}
                    onChange={(e) => update(row.id, { key: e.target.value })}
                    placeholder="e.g. Shelf life"
                    className="form-input form-input-sm px-3.5 text-sm font-medium"
                  />
                </div>
                <div>
                  <label htmlFor={`${rowId}-value`} className="sr-only">
                    {row.key.trim() || `Specification ${i + 1}`} value
                  </label>
                  <input
                    id={`${rowId}-value`}
                    type="text"
                    value={row.value}
                    maxLength={500}
                    list={suggestions ? `${rowId}-suggestions` : undefined}
                    onChange={(e) => update(row.id, { value: e.target.value })}
                    placeholder="Value"
                    className="form-input form-input-sm px-3.5 text-sm"
                  />
                  {suggestions && (
                    <datalist id={`${rowId}-suggestions`}>
                      {suggestions.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  )}
                </div>
                <div className="flex items-center gap-0.5 justify-end">
                  <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${row.key || 'row'} up`} className="btn btn-icon btn-ghost p-1.5">
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, i + 1)}
                    disabled={i === rows.length - 1}
                    aria-label={`Move ${row.key || 'row'} down`}
                    className="btn btn-icon btn-ghost p-1.5"
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
                    aria-label={`Remove ${row.key || 'row'}`}
                    className="btn btn-icon btn-ghost p-1.5 text-status-danger hover:bg-status-danger-bg"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {rows.length === 0 && <p className="text-xs text-ink-muted">No specifications yet.</p>}
      <FieldMessage id={id} error={error} />
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <button type="button" onClick={() => onChange([...rows, createSpecRow()])} className="btn btn-xs btn-secondary">
          <Plus className="w-3.5 h-3.5" aria-hidden />
          Add row
        </button>
        <button
          type="button"
          onClick={useTemplate}
          disabled={missing.length === 0}
          title={missing.length === 0 ? 'Every template key is already here' : `Adds: ${missing.join(', ')}`}
          className="btn btn-xs btn-outline"
        >
          <ListPlus className="w-3.5 h-3.5" aria-hidden />
          Use category template
        </button>
        {categoryName && <span className="text-[11px] text-ink-muted">for {categoryName}</span>}
      </div>
    </div>
  );
}
