'use client';

import React from 'react';
import { ImageIcon, Star } from 'lucide-react';
import { createVariant, namedAttributes, optionValue, priceSummary } from '../../lib/variants/model';
import { extraVariants, productVariant } from '../../lib/variants/productVariant';
import { issueFor, visibleIssues } from '../../lib/variants/validation';
import { fieldId, useVariantEditor } from './context';
import { formatMoney } from './fields';
import OptionField from './OptionField';

/** The element id of the product's row, which the error summary scrolls to. */
export const productRowId = (idPrefix: string) => `${idPrefix}-product-variant`;

/**
 * Variant 1: the product itself. Its name, price, discount, stock and photos are the product's fields above;
 * here the admin only picks its options (e.g. Weight: 100 gms). It is always the default variant.
 */
export default function ProductVariantRow() {
  const { state, dispatch, idPrefix, currency, defaultPrice, productDiscount, productName, productStock, images, issues, showRequired } =
    useVariantEditor();
  const named = namedAttributes(state.attributes);
  const product = productVariant(state.variants);
  const others = extraVariants(state.variants);
  const problems = product ? visibleIssues(issues.byVariant[product.id], showRequired) : [];
  const price = priceSummary(product ?? createVariant(), defaultPrice, productDiscount);
  const cover = images.find((img) => img.source !== 'variant');
  const comboError = issueFor(problems, 'optionValues');

  return (
    <div
      id={productRowId(idPrefix)}
      className={`rounded-lg border bg-canvas scroll-mt-28 ${problems.length > 0 ? 'border-status-danger' : 'border-primary/40'}`}
    >
      <div className="flex flex-wrap md:flex-nowrap items-center gap-x-3 gap-y-2 p-2.5 sm:p-3">
        <span className="relative w-11 h-11 shrink-0 rounded-md border border-border bg-surface overflow-hidden flex items-center justify-center">
          {cover ? <img src={cover.src} alt="" className="w-full h-full object-cover" /> : <ImageIcon className="w-4 h-4 text-ink-faint" aria-hidden />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-semibold text-ink truncate">{productName.trim() || 'This product'}</span>
            <span className="badge badge-primary text-[10px] px-2 py-0 shrink-0">
              <Star className="w-2.5 h-2.5" aria-hidden />
              Default
            </span>
          </span>
          <span className="block text-[11px] text-ink-muted mt-0.5">
            Variant 1 · this product. Its name, price, stock and photos are the ones above.
          </span>
        </span>
        <span className="flex items-center gap-4 shrink-0 text-xs w-full md:w-auto pl-14 md:pl-0">
          <span className="md:min-w-[72px] md:text-right">
            {price ? (
              <>
                <span className="font-heading font-semibold text-sm text-ink">{formatMoney(price.pays, currency)}</span>
                {price.was !== null && <span className="block text-[11px] text-ink-faint line-through">{formatMoney(price.was, currency)}</span>}
              </>
            ) : (
              <span className="text-status-danger">No price</span>
            )}
          </span>
          <span className={`md:min-w-[64px] ${Number(productStock) > 0 ? 'text-ink-secondary' : 'text-status-danger font-semibold'}`}>
            {Number(productStock) || 0} in stock
          </span>
        </span>
      </div>

      {named.length > 0 && (
        <div className="border-t border-border bg-surface rounded-b-lg px-3 sm:px-5 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {named.map((a) => (
              <OptionField
                key={a.id}
                id={product ? fieldId(idPrefix, product.id, `optionValues.${a.id}`) : `${idPrefix}-product-option-${a.id}`}
                attribute={a}
                // Optional until the attribute has values: a product without them is just a product
                required={a.values.some((v) => v.trim())}
                value={product ? optionValue(product, a.id) : ''}
                usedElsewhere={others.map((v) => optionValue(v, a.id))}
                onCommit={(value) => dispatch({ type: 'setProductOption', attributeId: a.id, value })}
                error={product ? issueFor(problems, `optionValues.${a.id}`) : undefined}
              />
            ))}
          </div>
          {comboError && <p className="form-error mt-1.5">{comboError}</p>}
        </div>
      )}
    </div>
  );
}
