'use client';

import React from 'react';
import type { VariantDraft, WeightUnit } from '../../../types/variant';
import { WEIGHT_UNITS } from '../../../lib/variants/model';
import SectionShell from '../SectionShell';
import { SelectField, TextField } from '../fields';
import { useVariantForm } from './useVariantForm';

export default function ShippingSection({ variant }: { variant: VariantDraft }) {
  const { set, error, fid } = useVariantForm(variant);
  return (
    <SectionShell variant={variant} section="shipping" description="Used for courier rates and the product label.">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-2 items-start">
          <TextField
            id={fid('netWeight')}
            label="Net weight / volume"
            type="number"
            value={variant.netWeight}
            onChange={(netWeight) => set({ netWeight })}
            error={error('netWeight')}
          />
          <SelectField
            id={fid('netWeightUnit')}
            label="Unit"
            value={variant.netWeightUnit}
            onChange={(unit) => set({ netWeightUnit: unit as WeightUnit })}
            options={WEIGHT_UNITS.map((u) => ({ value: u, label: u }))}
          />
        </div>
        <TextField
          id={fid('shippingWeight')}
          label="Shipping weight"
          type="number"
          suffix="g"
          value={variant.shippingWeight}
          onChange={(shippingWeight) => set({ shippingWeight })}
          hint="Packed, including the box."
          error={error('shippingWeight')}
        />
        <TextField
          id={fid('packSize')}
          label="Pack size"
          type="number"
          integer
          suffix="units"
          value={variant.packSize}
          onChange={(packSize) => set({ packSize })}
          placeholder="1"
          hint="Units per pack."
          error={error('packSize')}
        />
      </div>
      <fieldset className="mt-3">
        <legend className="block text-xs font-medium text-ink-muted mb-1">Package dimensions (L × W × H)</legend>
        <div className="grid grid-cols-3 gap-2 md:max-w-xl">
          {(['length', 'width', 'height'] as const).map((key) => (
            <TextField
              key={key}
              id={fid(key)}
              label={<span className="capitalize">{key}</span>}
              type="number"
              suffix="cm"
              value={variant[key]}
              onChange={(value) => set({ [key]: value })}
              error={error(key)}
            />
          ))}
        </div>
      </fieldset>
    </SectionShell>
  );
}
