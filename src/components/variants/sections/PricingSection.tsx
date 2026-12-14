'use client';

import React from 'react';
import type { VariantDraft } from '../../../types/variant';
import { GST_RATES, discountFromMrp, effectiveSellingPrice, margin, numberOrNull, priceSummary } from '../../../lib/variants/model';
import SectionShell from '../SectionShell';
import { SelectField, TextField, Toggle, formatMoney } from '../fields';
import { useVariantForm } from './useVariantForm';

export default function PricingSection({ variant }: { variant: VariantDraft }) {
  const { set, error, fid, currency, defaultPrice, productDiscount } = useVariantForm(variant);
  const selling = effectiveSellingPrice(variant, defaultPrice);
  const mrp = numberOrNull(variant.mrp);
  const summary = priceSummary(variant, defaultPrice, productDiscount);
  const profit = margin(variant, defaultPrice);
  const defaultNum = Number(defaultPrice) || 0;

  const discountText =
    mrp !== null && Number.isFinite(mrp) && mrp > 0
      ? `${discountFromMrp(mrp, selling)}%`
      : productDiscount > 0
        ? `${productDiscount}% (product)`
        : '0%';

  return (
    <SectionShell variant={variant} section="pricing">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        <TextField
          id={fid('mrp')}
          label="MRP"
          type="number"
          prefix={currency}
          value={variant.mrp}
          onChange={(v) => set({ mrp: v })}
          placeholder="Optional"
          hint="Printed price; shown struck through."
          error={error('mrp')}
        />
        <TextField
          id={fid('sellingPrice')}
          label="Selling price"
          type="number"
          prefix={currency}
          required={variant.status === 'active' && defaultNum <= 0}
          value={variant.sellingPrice}
          onChange={(v) => set({ sellingPrice: v })}
          placeholder={defaultNum > 0 ? `${defaultNum} (default)` : '0.00'}
          hint={variant.sellingPrice.trim() === '' && defaultNum > 0 ? `Blank uses the default price, ${formatMoney(defaultNum, currency)}.` : undefined}
          error={error('sellingPrice')}
        />
        <TextField
          id={fid('discountPercent')}
          label="Discount"
          value={discountText}
          onChange={() => undefined}
          readOnly
          hint={
            summary
              ? `Customers pay ${formatMoney(summary.pays, currency)}${summary.source === 'product' ? ' after the product discount' : ''}.`
              : 'Worked out from the MRP and selling price.'
          }
        />
        <TextField
          id={fid('costPrice')}
          label="Cost price"
          type="number"
          prefix={currency}
          value={variant.costPrice}
          onChange={(v) => set({ costPrice: v })}
          placeholder="Optional"
          hint="Never shown to customers."
          error={error('costPrice')}
        />
        {variant.costPrice.trim() !== '' && (
          <TextField
            id={fid('margin')}
            label="Margin"
            value={profit ? `${formatMoney(profit.amount, currency)} (${profit.percent}%)` : '—'}
            onChange={() => undefined}
            readOnly
            hint="Selling price − cost price."
          />
        )}
        <SelectField
          id={fid('gstRate')}
          label="GST rate"
          value={variant.gstRate}
          onChange={(gstRate) => set({ gstRate })}
          placeholder="Not set"
          options={GST_RATES.map((r) => ({ value: r, label: `${r}%` }))}
          error={error('gstRate')}
        />
        <TextField
          id={fid('hsnCode')}
          label="HSN code"
          value={variant.hsnCode}
          onChange={(hsnCode) => set({ hsnCode: hsnCode.replace(/\D/g, '') })}
          placeholder="e.g. 20052000"
          maxLength={8}
          error={error('hsnCode')}
        />
      </div>
      <Toggle
        id={fid('priceIncludesTax')}
        className="mt-3 md:max-w-md"
        label="Prices include GST"
        description={variant.priceIncludesTax ? 'MRP and selling price are tax-inclusive.' : 'GST is added on top at checkout.'}
        checked={variant.priceIncludesTax}
        onChange={(priceIncludesTax) => set({ priceIncludesTax })}
      />
    </SectionShell>
  );
}
