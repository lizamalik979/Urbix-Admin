'use client';

import React from 'react';
import type { ProductAttribute, VariantPrice } from '../types/product';

export interface VariantPriceEditorProps {
  attributes?: ProductAttribute[];
  prices?: VariantPrice[];
  onChange: (prices: VariantPrice[]) => void;
  /** Base product price; form state may hold it as a string. */
  basePrice?: number | string;
  currency?: string;
}

/**
 * Per-option price adjustments, e.g. Size = "XL" → +20 or Size = "S" → −10.
 * The storefront and checkout price a selection as: base price + adjustments, then the product discount.
 *
 * prices: [{ attribute, value, priceDelta }]
 */
const VariantPriceEditor = ({ attributes = [], prices = [], onChange, basePrice = 0, currency = '₹' }: VariantPriceEditorProps) => {
  const usableAttributes = attributes.filter((a) => a.name?.trim() && a.values?.length > 0);
  if (usableAttributes.length === 0) return null;

  const base = Number(basePrice) || 0;
  const deltaFor = (attribute: string, value: string): number | '' =>
    prices.find((p) => p.attribute === attribute && p.value === value)?.priceDelta ?? '';

  const setDelta = (attribute: string, value: string, raw: string) => {
    const rest = prices.filter((p) => !(p.attribute === attribute && p.value === value));
    const num = raw === '' || raw === '-' ? null : Number(raw);
    onChange(num === null || !Number.isFinite(num) || num === 0 ? rest : [...rest, { attribute, value, priceDelta: num }]);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-ink-muted">
        Optional. Add or subtract from the base price for specific options (e.g. XL +20). Leave blank to use the base price.
      </p>
      {usableAttributes.map((attr) => {
        const name = attr.name.trim();
        return (
          <div key={name} className="space-y-1.5">
            <span className="block nav-label text-ink-muted">
              {name}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {attr.values.map((value) => {
                const delta = deltaFor(name, value);
                const final = base + (Number(delta) || 0);
                return (
                  <label key={value} className="flex items-center gap-2 text-xs">
                    <span className="min-w-20 font-medium text-ink truncate" title={value}>{value}</span>
                    <span className="text-ink-muted">±{currency}</span>
                    <input
                      type="number"
                      step="0.01"
                      inputMode="decimal"
                      value={delta}
                      onChange={(e) => setDelta(name, value, e.target.value)}
                      placeholder="0"
                      aria-label={`Price adjustment for ${name} ${value}`}
                      className="form-input form-input-sm w-24 px-3 text-xs"
                    />
                    <span className={`font-heading text-xs ${final < 0 ? 'text-status-danger font-semibold' : 'text-ink-muted'}`}>
                      = {currency}{Math.round(final * 100) / 100}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default VariantPriceEditor;
