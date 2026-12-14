'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { VariantStatus } from '../../types/variant';
import { VARIANT_STATUSES, type BulkPatch } from '../../lib/variants/model';
import { useVariantEditor } from './context';

/** Appears when variants are ticked: set price, stock or status on all of them at once. */
export default function BulkEditBar() {
  const { state, dispatch, currency, idPrefix } = useVariantEditor();
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [status, setStatus] = useState<VariantStatus | ''>('');
  const count = state.selectedIds.length;
  if (count === 0) return null;

  const apply = (patch: BulkPatch, reset: () => void) => {
    dispatch({ type: 'bulkEdit', patch });
    reset();
  };
  const id = (name: string) => `${idPrefix}-bulk-${name}`;
  const priceValid = price.trim() !== '' && Number.isFinite(Number(price)) && Number(price) >= 0;
  const stockValid = stock.trim() !== '' && Number.isFinite(Number(stock)) && Number(stock) >= 0;

  return (
    <div
      role="region"
      aria-label="Bulk edit selected variants"
      className="rounded-lg border border-primary/40 bg-primary-50 dark:bg-primary/10 p-3 flex flex-wrap items-end gap-x-4 gap-y-3 shadow-luxury-sm"
    >
      <div className="flex items-center gap-2 mr-auto self-center">
        <span className="font-heading text-sm font-semibold text-ink">
          {count} selected
        </span>
        <button type="button" onClick={() => dispatch({ type: 'selectAll', selected: false })} className="btn btn-xs btn-ghost" aria-label="Clear selection">
          <X className="w-3.5 h-3.5" aria-hidden />
          Clear
        </button>
      </div>

      <div className="flex items-end gap-1.5 w-full sm:w-auto">
        <div className="flex-1 sm:flex-none">
          <label htmlFor={id('price')} className="block text-[11px] font-medium text-ink-muted mb-0.5">
            Price ({currency})
          </label>
          <input id={id('price')} type="number" min="0" step="any" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="form-input form-input-sm w-full sm:w-28 px-3 text-sm bg-surface" />
        </div>
        <button type="button" disabled={!priceValid} onClick={() => apply({ sellingPrice: price }, () => setPrice(''))} className="btn btn-xs btn-secondary h-10">
          Set
        </button>
      </div>

      <div className="flex items-end gap-1.5 w-full sm:w-auto">
        <div className="flex-1 sm:flex-none">
          <label htmlFor={id('stock')} className="block text-[11px] font-medium text-ink-muted mb-0.5">
            Stock
          </label>
          <input id={id('stock')} type="number" min="0" step="1" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} className="form-input form-input-sm w-full sm:w-24 px-3 text-sm bg-surface" />
        </div>
        <button type="button" disabled={!stockValid} onClick={() => apply({ stock }, () => setStock(''))} className="btn btn-xs btn-secondary h-10">
          Set
        </button>
      </div>

      <div className="flex items-end gap-1.5 w-full sm:w-auto">
        <div className="flex-1 sm:flex-none">
          <label htmlFor={id('status')} className="block text-[11px] font-medium text-ink-muted mb-0.5">
            Status
          </label>
          <select id={id('status')} value={status} onChange={(e) => setStatus(e.target.value as VariantStatus | '')} className="form-input form-input-sm w-full sm:w-28 px-3 text-sm bg-surface cursor-pointer">
            <option value="">Choose…</option>
            {VARIANT_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <button type="button" disabled={!status} onClick={() => status && apply({ status }, () => setStatus(''))} className="btn btn-xs btn-secondary h-10">
          Set
        </button>
      </div>
    </div>
  );
}
