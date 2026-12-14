'use client';

import React from 'react';
import type { VariantDraft } from '../../../types/variant';
import SectionShell from '../SectionShell';
import ChipsInput from '../ChipsInput';
import { FieldMessage } from '../fields';
import { useVariantForm } from './useVariantForm';

export default function DetailsSection({ variant }: { variant: VariantDraft }) {
  const { set, error, fid, productDescription } = useVariantForm(variant);
  const id = fid('shortDescription');
  const descError = error('shortDescription');
  return (
    <SectionShell variant={variant} section="details" description="Optional. Leave empty to use the product's text.">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div>
          <label htmlFor={id} className="block text-xs font-medium text-ink-muted mb-1">
            Short description
          </label>
          <textarea
            id={id}
            rows={3}
            maxLength={500}
            value={variant.shortDescription}
            onChange={(e) => set({ shortDescription: e.target.value })}
            placeholder={productDescription.trim() ? productDescription.trim().slice(0, 240) : 'Uses the product description'}
            aria-invalid={descError ? true : undefined}
            aria-describedby={descError ? `${id}-error` : `${id}-hint`}
            className={`form-input text-sm min-h-24 px-3.5 py-2.5 ${descError ? 'form-input-error' : ''}`}
          />
          <FieldMessage id={id} error={descError} hint={`${variant.shortDescription.length}/500`} />
        </div>
        <ChipsInput
          id={fid('highlights')}
          label="Highlights"
          values={variant.highlights}
          onChange={(highlights) => set({ highlights })}
          placeholder="e.g. No palm oil, then Enter"
          hint="Short bullet points, up to 10."
          max={10}
          error={error('highlights')}
        />
      </div>
    </SectionShell>
  );
}
