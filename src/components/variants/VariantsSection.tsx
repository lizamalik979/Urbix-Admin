'use client';

import React, { useMemo, useState, type Dispatch } from 'react';
import { toast } from 'react-toastify';
import { Info, Plus, Wand2 } from 'lucide-react';
import type { VariantPickerImage } from '../../types/product';
import type { VariantEditorState } from '../../types/variant';
import type { VariantEditorAction } from '../../lib/variants/reducer';
import type { ValidationResult } from '../../lib/variants/validation';
import {
  MAX_VARIANTS,
  addVariantBlocker,
  generateBlocker,
  lowestActivePrice,
  totalStock,
  type GenerateBlocker,
} from '../../lib/variants/model';
import { isFoodCategory } from '../../lib/variants/categoryConfig';
import { extraVariants, generateWithProduct } from '../../lib/variants/productVariant';
import { ConfirmDialog } from '../ui';
import { VariantEditorProvider, type ConfirmRequest, type VariantEditorContextValue } from './context';
import { formatMoney } from './fields';
import AttributeEditor from './AttributeEditor';
import BulkEditBar from './BulkEditBar';
import VariantList from './VariantList';
import ProductVariantRow from './ProductVariantRow';

export interface VariantsSectionProps {
  state: VariantEditorState;
  dispatch: Dispatch<VariantEditorAction>;
  /** Prefix for element ids, unique per page. */
  idPrefix: string;
  currency: string;
  defaultPrice: number | string;
  productDiscount: number;
  /** Used as the title of variants without their own. */
  productName: string;
  /** The product's own stock (it is variant 1). */
  productStock: number | string;
  productDescription: string;
  category: string;
  /** The product gallery, as picker images; the first is the product cover. */
  images: VariantPickerImage[];
  issues: ValidationResult;
  showRequired: boolean;
  /** Adds files to the product gallery and returns their refs. */
  onUploadImages: (files: FileList) => string[];
}

/**
 * "Variants & Bespoke Attributes": the attribute editor, "Generate variants", the bulk-edit bar and the
 * variant cards. Used by both Add Product and Edit Product; the page owns the reducer state so it can
 * validate and save it.
 */
/** Looks disabled but still takes the click, so it can explain itself. */
const BLOCKED = 'opacity-50 cursor-not-allowed';

export default function VariantsSection(props: VariantsSectionProps) {
  const { state, dispatch, images, category, currency, defaultPrice, productDiscount } = props;
  const [pending, setPending] = useState<ConfirmRequest | null>(null);
  const coverImageId = images[0]?.ref;

  const context = useMemo<VariantEditorContextValue>(
    () => ({
      ...props,
      isFood: isFoodCategory(category),
      knownImages: new Set(images.map((img) => img.ref)),
      confirm: setPending,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- props is a fresh object each render; list what it carries
    [state, dispatch, props.idPrefix, currency, defaultPrice, productDiscount, props.productName, props.productStock, props.productDescription, category, images, props.issues, props.showRequired, props.onUploadImages]
  );

  const preview = generateWithProduct(state.attributes, state.variants);
  const extras = extraVariants(state.variants);
  const blocker = generateBlocker(state.attributes, state.variants);
  const addBlocker = addVariantBlocker(state.attributes, state.variants);
  const activeCount = state.variants.filter((v) => v.status === 'active').length;
  const fromPrice = lowestActivePrice(state.variants, defaultPrice);
  const mrpIgnoresDiscount = productDiscount > 0 && state.variants.some((v) => v.mrp.trim() !== '');

  // The buttons stay clickable when blocked (aria-disabled): clicking one first blurs a value typed but not
  // yet confirmed with Enter, which commits it, and a click that still can't run says why and goes to the field
  const explain = (b: GenerateBlocker) => {
    toast.info(b.message);
    if (b.attributeId && b.field) document.getElementById(`${props.idPrefix}-attr-${b.attributeId}-${b.field}`)?.focus();
  };

  const generate = () => {
    if (blocker) return explain(blocker);
    dispatch({ type: 'generate', coverImageId });
    const parts = [`Added ${preview.added} variant${preview.added === 1 ? '' : 's'}`];
    if (preview.existing > 0) parts.push(`${preview.existing} already existed`);
    if (preview.overLimit > 0) parts.push(`${preview.overLimit} left out (limit ${MAX_VARIANTS})`);
    toast.success(parts.join(' · '));
  };

  return (
    <VariantEditorProvider value={context}>
      <div
        className="space-y-5"
        // Enter in a variant field shouldn't publish the whole product
        onKeyDown={(e) => {
          const target = e.target as HTMLElement;
          if (e.key === 'Enter' && target.tagName === 'INPUT') e.preventDefault();
        }}
      >
        <AttributeEditor />

        <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-primary-50 dark:bg-primary/10 border border-primary/20">
          <button type="button" onClick={generate} aria-disabled={blocker !== null} className={`btn btn-sm btn-primary ${blocker ? BLOCKED : ''}`}>
            <Wand2 className="w-4 h-4" aria-hidden />
            Generate variants{preview.added > 0 ? ` (${preview.added} new)` : ''}
          </button>
          <p className="text-xs text-ink-secondary flex-1 min-w-[200px]">
            {blocker ? blocker.message : 'The product takes the first combination; every other one becomes a variant. Existing variants are kept as they are.'}
          </p>
        </div>

        <div className="pt-4 border-t border-border space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h4 className="nav-label">Variants</h4>
              <p className="text-xs text-ink-muted mt-1">
                {extras.length === 0
                  ? 'This product is variant 1. Add more variants for its other options (e.g. 250 gms); each shares the product details and has its own title, price, stock and photos.'
                  : `${state.variants.length} variants · ${activeCount} active · ${totalStock(state.variants)} units in stock${
                      fromPrice !== null ? ` · from ${formatMoney(fromPrice, currency)}` : ''
                    }`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => (addBlocker ? explain(addBlocker) : dispatch({ type: 'addVariant', coverImageId }))}
              aria-disabled={addBlocker !== null}
              title={addBlocker?.message}
              className={`btn btn-sm btn-secondary ${addBlocker ? BLOCKED : ''}`}
            >
              <Plus className="w-4 h-4" aria-hidden />
              Add variant
            </button>
          </div>

          {mrpIgnoresDiscount && (
            <p className="form-alert text-xs py-2">
              <Info className="w-4 h-4 shrink-0 mt-px" aria-hidden />
              Variants with an MRP sell at their selling price; the {productDiscount}% product discount only applies to variants without one.
            </p>
          )}

          <BulkEditBar />
          <ProductVariantRow />
          {extras.length > 0 && <VariantList />}
        </div>
      </div>

      <ConfirmDialog
        isOpen={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={() => {
          pending?.onConfirm();
          setPending(null);
        }}
        title={pending?.title}
        description={pending?.description}
        confirmLabel={pending?.confirmLabel}
        variant={pending?.variant ?? 'warning'}
      />
    </VariantEditorProvider>
  );
}
