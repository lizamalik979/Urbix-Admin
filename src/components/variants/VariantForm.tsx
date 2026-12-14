'use client';

import React from 'react';
import type { VariantDraft } from '../../types/variant';
import { displayTitle, namedAttributes, optionValue, priceSummary } from '../../lib/variants/model';
import { sectionId } from './context';
import ImagePicker from './ImagePicker';
import { StatusControl, TextField, formatMoney } from './fields';
import OptionField from './OptionField';
import { useVariantForm } from './sections/useVariantForm';

/**
 * The fields of one expanded variant. A variant shares everything else with the product (description,
 * category, bestseller…); only what actually differs per variant is asked for here: its options, title,
 * price, stock and photos, plus whether it is live. (The product itself is variant 1 and the default; this
 * form is for the variants after it.)
 */
export default function VariantForm({ variant }: { variant: VariantDraft }) {
  const { state, dispatch, set, error, fid, idPrefix, currency, defaultPrice, productDiscount, productName, images, onUploadImages } =
    useVariantForm(variant);
  const named = namedAttributes(state.attributes);
  const comboError = error('optionValues');
  const defaultNum = Number(defaultPrice) || 0;
  const summary = priceSummary(variant, defaultPrice, productDiscount);
  // Older variants may carry an MRP; show it only then, so it can still be changed or cleared
  const hasMrp = variant.mrp.trim() !== '';

  const priceHint = summary
    ? summary.source === 'none'
      ? variant.sellingPrice.trim() === '' && defaultNum > 0
        ? `Blank uses the product price, ${formatMoney(defaultNum, currency)}.`
        : undefined
      : `Customers pay ${formatMoney(summary.pays, currency)} (${summary.discountPercent}% off${summary.source === 'product' ? ', product discount' : ''}).`
    : defaultNum > 0
      ? `Blank uses the product price, ${formatMoney(defaultNum, currency)}.`
      : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-x-8 gap-y-6 py-5">
      {/* Left: what this variant is, and what it costs */}
      <div className="space-y-4 min-w-0">
        <div id={sectionId(idPrefix, variant.id, 'identity')} className="scroll-mt-[140px] space-y-3">
          {named.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {named.map((a) => (
                <OptionField
                  key={a.id}
                  id={fid(`optionValues.${a.id}`)}
                  attribute={a}
                  required={variant.status === 'active'}
                  value={optionValue(variant, a.id)}
                  usedElsewhere={state.variants.filter((v) => v.id !== variant.id).map((v) => optionValue(v, a.id))}
                  onCommit={(value) => dispatch({ type: 'setOptionValue', id: variant.id, attributeId: a.id, value })}
                  error={error(`optionValues.${a.id}`)}
                />
              ))}
            </div>
          )}
          {comboError && <p className="form-error">{comboError}</p>}

          <TextField
            id={fid('title')}
            label="Variant title"
            value={variant.title}
            onChange={(title) => dispatch({ type: 'setTitle', id: variant.id, title })}
            placeholder={productName.trim() || 'Same as the product name'}
            maxLength={200}
            hint={variant.title.trim() ? 'Clear it to use the product name.' : 'Blank uses the product name.'}
            error={error('title')}
          />
        </div>

        <div id={sectionId(idPrefix, variant.id, 'pricing')} className="scroll-mt-[140px] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          <TextField
            id={fid('sellingPrice')}
            label={`Price (${currency})`}
            type="number"
            prefix={currency}
            required={variant.status === 'active' && defaultNum <= 0}
            value={variant.sellingPrice}
            onChange={(sellingPrice) => set({ sellingPrice })}
            placeholder={defaultNum > 0 ? String(defaultNum) : '0.00'}
            hint={priceHint}
            error={error('sellingPrice')}
          />
          {hasMrp && (
            <TextField
              id={fid('mrp')}
              label={`MRP (${currency})`}
              type="number"
              prefix={currency}
              value={variant.mrp}
              onChange={(mrp) => set({ mrp })}
              hint="Clear it to use the product discount instead."
              error={error('mrp')}
            />
          )}
          <div id={sectionId(idPrefix, variant.id, 'inventory')} className="scroll-mt-[140px]">
            <TextField
              id={fid('stock')}
              label="Stock units"
              type="number"
              integer
              required={variant.status === 'active' && variant.trackInventory}
              value={variant.stock}
              onChange={(stock) => set({ stock })}
              suffix="units"
              hint={variant.trackInventory ? undefined : 'Not tracked: always shown in stock.'}
              error={error('stock')}
            />
          </div>
        </div>

        <div className="sm:max-w-md pt-1">
          <StatusControl id={fid('status')} value={variant.status} onChange={(status) => set({ status })} error={error('status')} />
        </div>
      </div>

      {/* Right: photos */}
      <div id={sectionId(idPrefix, variant.id, 'media')} className="scroll-mt-[140px] min-w-0">
        <ImagePicker
          id={fid('imageIds')}
          variantName={displayTitle(variant, state.attributes)}
          images={images}
          selected={variant.imageIds}
          onChange={(imageIds) => set({ imageIds })}
          onUpload={(files) => dispatch({ type: 'addImages', id: variant.id, refs: onUploadImages(files) })}
          error={error('imageIds')}
        />
      </div>
    </div>
  );
}

