'use client';

import React from 'react';
import type { VariantDraft } from '../../../types/variant';
import { autoTitle, namedAttributes, optionValue } from '../../../lib/variants/model';
import SectionShell from '../SectionShell';
import { SelectField, StatusControl, TextField, Toggle } from '../fields';
import { useVariantForm } from './useVariantForm';

export default function IdentitySection({ variant }: { variant: VariantDraft }) {
  const { state, dispatch, set, error, fid } = useVariantForm(variant);
  const named = namedAttributes(state.attributes);
  const auto = autoTitle(variant, state.attributes);
  const comboError = error('optionValues');

  return (
    <SectionShell variant={variant} section="identity" applyLabel="Apply status to all">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {named.map((a) => (
          <SelectField
            key={a.id}
            id={fid(`optionValues.${a.id}`)}
            label={a.name.trim()}
            required={variant.status === 'active'}
            value={optionValue(variant, a.id)}
            onChange={(value) => dispatch({ type: 'setOptionValue', id: variant.id, attributeId: a.id, value })}
            placeholder={a.values.length > 0 ? `Choose a ${a.name.trim()}` : 'Add values above first'}
            options={a.values.map((v) => ({ value: v, label: v }))}
            error={error(`optionValues.${a.id}`)}
          />
        ))}
      </div>
      {comboError && <p className="form-error mt-1.5">{comboError}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 mt-3">
        <TextField
          id={fid('title')}
          label="Title"
          className="md:col-span-2 xl:col-span-1"
          value={variant.title}
          onChange={(title) => dispatch({ type: 'setTitle', id: variant.id, title })}
          placeholder={auto || 'e.g. 150 g / Peri Peri'}
          maxLength={200}
          hint={variant.titleEdited ? 'Clear it to follow the option values again.' : 'Follows the option values until you edit it.'}
          error={error('title')}
        />
        <TextField
          id={fid('sku')}
          label="SKU"
          value={variant.sku}
          onChange={(sku) => set({ sku })}
          placeholder="e.g. CHIPS-150-PERI"
          maxLength={60}
          hint="Unique across the catalogue."
          error={error('sku')}
        />
        <TextField
          id={fid('barcode')}
          label="Barcode (EAN / UPC)"
          value={variant.barcode}
          onChange={(barcode) => set({ barcode: barcode.replace(/\s/g, '') })}
          placeholder="Optional"
          maxLength={14}
          error={error('barcode')}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3 items-start">
        <StatusControl id={fid('status')} value={variant.status} onChange={(status) => set({ status })} error={error('status')} />
        <div>
          <Toggle
            id={fid('isDefault')}
            label="Default variant"
            description={variant.isDefault ? 'Shown first on the storefront. Make another variant the default to change it.' : 'Show this variant first on the storefront.'}
            checked={variant.isDefault}
            disabled={variant.isDefault}
            onChange={(on) => on && dispatch({ type: 'setDefault', id: variant.id })}
          />
          {error('isDefault') && <p className="form-error mt-1">{error('isDefault')}</p>}
        </div>
      </div>
    </SectionShell>
  );
}
