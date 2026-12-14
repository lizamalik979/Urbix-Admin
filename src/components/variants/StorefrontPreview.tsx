'use client';

import React, { useState } from 'react';
import { Check, Package, ShoppingBag, Sparkles } from 'lucide-react';
import type { VariantPickerImage } from '../../types/product';
import type { VariantAttribute, VariantDraft } from '../../types/variant';
import {
  comboKey,
  createVariant,
  defaultVariant,
  displayTitle,
  priceSummary,
  type PriceSummary,
  stockState,
  usableAttributes,
  variantStock,
} from '../../lib/variants/model';
import { formatMoney } from './fields';
import { formatSpecWeight, type SpecificationsDraft } from '../../lib/productSpecifications';

export interface StorefrontPreviewProps {
  name: string;
  description: string;
  category: string;
  bestseller: boolean;
  currency: string;
  defaultPrice: number | string;
  productDiscount: number;
  /** Product-level stock, used when there are no variants. */
  productStock: number;
  /** The product gallery; the first is the cover. */
  images: VariantPickerImage[];
  attributes: VariantAttribute[];
  variants: VariantDraft[];
  /** Product-level specifications, shown under the price. */
  specifications?: SpecificationsDraft;
}

const BADGE = {
  in: 'bg-status-success-bg text-status-success border-status-success-border',
  low: 'bg-status-warning-bg text-status-warning border-status-warning-border',
  out: 'bg-status-danger-bg text-status-danger border-status-danger-border',
};

/**
 * The customer's view of the product. With variants it shows an option picker per attribute; picking a
 * combination shows that variant's image, title, price, MRP, discount, stock badge, description and
 * highlights. It starts on the default variant.
 */
export default function StorefrontPreview({
  name,
  description,
  category,
  bestseller,
  currency,
  defaultPrice,
  productDiscount,
  productStock,
  images,
  attributes,
  variants,
  specifications,
}: StorefrontPreviewProps) {
  // The shopper's picks; null follows the default variant
  const [picked, setPicked] = useState<Record<string, string> | null>(null);
  const [zoom, setZoom] = useState({ active: false, x: 50, y: 50 });

  const fallback = defaultVariant(variants);
  const choice: Record<string, string> = picked ?? (fallback ? { ...fallback.optionValues } : {});
  const pickers = usableAttributes(attributes);
  const key = comboKey(createVariant({ optionValues: choice }), attributes);
  const selected = variants.length === 0 ? undefined : key === null ? undefined : variants.find((v) => comboKey(v, attributes) === key);
  const hasVariants = variants.length > 0;

  const known = new Map(images.map((img) => [img.ref, img.src]));
  const imageSrc = (selected && selected.imageIds.map((r) => known.get(r)).find(Boolean)) || images[0]?.src || null;

  // Price: the chosen variant's; else "From" the cheapest active variant; else the product's own price
  const cheapest = hasVariants && !selected
    ? variants
        .filter((v) => v.status === 'active')
        .map((v) => priceSummary(v, defaultPrice, productDiscount))
        .filter((p): p is PriceSummary => p !== null)
        .sort((a, b) => a.pays - b.pays)[0] ?? null
    : null;
  const shown = selected
    ? priceSummary(selected, defaultPrice, productDiscount)
    : hasVariants
      ? cheapest
      : priceSummary(createVariant(), defaultPrice, productDiscount);
  const showFrom = cheapest !== null;

  const level = selected ? stockState(selected) : hasVariants ? null : productStock <= 0 ? 'out' : productStock <= 5 ? 'low' : 'in';
  const stockText =
    level === null
      ? null
      : level === 'out'
        ? 'Out of stock'
        : level === 'low'
          ? selected && !selected.trackInventory
            ? 'In stock'
            : `Low stock${selected ? ` (${variantStock(selected)})` : ` (${productStock})`}`
          : 'In stock';

  const text = selected?.shortDescription.trim() || description.trim();
  // A variant's own highlights win over the product's benefits
  const benefits = specifications?.benefits.map((b) => b.trim()).filter(Boolean) ?? [];
  const highlights = selected?.highlights.length ? selected.highlights : benefits;
  const facts = specifications
    ? [
        { label: 'Net wt.', value: formatSpecWeight(specifications.weight.trim(), specifications.weightUnit) },
        { label: 'Serves', value: specifications.servings.trim() },
        { label: 'Shelf life', value: specifications.shelfLife.trim() },
      ].filter((f) => f.value)
    : [];
  const ingredients = specifications?.ingredients ?? [];

  return (
    <div className="card p-4 sm:p-5 space-y-4">
      <div
        onMouseEnter={() => imageSrc && setZoom((z) => ({ ...z, active: true }))}
        onMouseLeave={() => setZoom((z) => ({ ...z, active: false }))}
        onMouseMove={(e) => {
          if (!imageSrc) return;
          const rect = e.currentTarget.getBoundingClientRect();
          setZoom({
            active: true,
            x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
            y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
          });
        }}
        className={`relative w-full aspect-square rounded-lg bg-canvas border border-border overflow-hidden flex items-center justify-center ${imageSrc ? 'cursor-zoom-in' : ''}`}
      >
        {imageSrc ? (
          <>
            <img
              src={imageSrc}
              alt={name || 'Preview'}
              className="w-full h-full object-contain p-2 transition-transform duration-150 ease-out"
              style={{ transform: zoom.active ? 'scale(2.5)' : 'scale(1)', transformOrigin: `${zoom.x}% ${zoom.y}%` }}
            />
            {!zoom.active && (
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[10px] font-medium px-2.5 py-1 rounded-full bg-espresso/60 text-white pointer-events-none">
                Hover to zoom
              </span>
            )}
          </>
        ) : (
          <div className="text-center p-6 space-y-2 text-ink-faint">
            <Package className="w-12 h-12 mx-auto stroke-[1.2]" aria-hidden />
            <p className="text-xs">Upload images to preview the customer thumbnail</p>
          </div>
        )}
        {bestseller && (
          <span className="absolute top-3 left-3 badge gap-1 px-2.5 py-0.5 text-[10px] uppercase tracking-wider bg-status-warning-bg text-status-warning border-status-warning-border">
            <Sparkles className="w-2.5 h-2.5" aria-hidden />
            Bestseller
          </span>
        )}
        {level && stockText && <span className={`absolute top-3 right-3 badge text-[10px] px-2.5 py-0.5 ${BADGE[level]}`}>{stockText}</span>}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>{category || 'Uncategorized'}</span>
          <span className="font-heading font-semibold tracking-[0.2em] text-xs text-primary">URBIX</span>
        </div>

        <h4 className="font-heading text-lg font-semibold text-ink leading-snug line-clamp-2">
          {name.trim() || 'Untitled Product'}
          {selected && <span className="block text-sm font-medium text-ink-secondary">{displayTitle(selected, attributes)}</span>}
        </h4>

        {selected && selected.status !== 'active' && (
          <p className="text-[11px] font-semibold text-status-warning">
            {selected.status === 'draft' ? 'Draft' : 'Hidden'}: shoppers won&apos;t see this variant.
          </p>
        )}

        <p className="text-sm text-ink-muted line-clamp-3 leading-relaxed">{text || 'Product description will appear here...'}</p>

        <div className="pt-1 flex items-baseline gap-2 flex-wrap" aria-live="polite">
          {shown ? (
            <>
              <span className="font-heading text-2xl font-semibold text-ink">
                {showFrom && <span className="text-sm font-medium text-ink-muted mr-1">From</span>}
                {formatMoney(shown.pays, currency)}
              </span>
              {shown.was !== null && <span className="font-heading text-sm text-ink-faint line-through">{formatMoney(shown.was, currency)}</span>}
              {shown.discountPercent > 0 && shown.was !== null && <span className="badge badge-success text-[10px] px-2 py-0.5">{shown.discountPercent}% OFF</span>}
            </>
          ) : (
            <span className="text-sm text-ink-muted">Price not set</span>
          )}
        </div>

        {highlights.length > 0 && (
          <ul className="pt-1 space-y-1">
            {highlights.map((h) => (
              <li key={h} className="flex items-start gap-1.5 text-xs text-ink-secondary">
                <Check className="w-3.5 h-3.5 text-status-success shrink-0 mt-px" aria-hidden />
                {h}
              </li>
            ))}
          </ul>
        )}

        {(facts.length > 0 || ingredients.length > 0) && (
          <div className="pt-3 space-y-2 border-t border-border">
            {facts.length > 0 && (
              <dl className="grid grid-cols-3 gap-2">
                {facts.map((f) => (
                  <div key={f.label} className="min-w-0 rounded-md bg-canvas-subtle px-2 py-1.5">
                    <dt className="text-[10px] uppercase tracking-wide text-ink-muted">{f.label}</dt>
                    <dd className="text-xs font-semibold text-ink truncate" title={f.value}>
                      {f.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {ingredients.length > 0 && (
              <p className="text-[11px] text-ink-secondary leading-relaxed line-clamp-2">
                <span className="font-semibold text-ink">Ingredients: </span>
                {ingredients.join(', ')}
              </p>
            )}
          </div>
        )}

        {pickers.length > 0 && (
          <div className="pt-3 space-y-2.5 border-t border-border">
            {pickers.map((a) => (
              <div key={a.id} role="radiogroup" aria-label={`${a.name} (preview)`} className="flex items-center gap-1.5 flex-wrap text-xs">
                <span className="text-xs text-ink-muted mr-0.5">{a.name}:</span>
                {a.values.map((value) => {
                  const on = (choice[a.id] ?? '') === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setPicked({ ...choice, [a.id]: value })}
                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-medium cursor-pointer transition focus-ring ${
                        on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-canvas text-ink hover:border-primary'
                      }`}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>
            ))}
            {hasVariants && key !== null && !selected && <p className="text-[11px] text-status-warning">No variant for this combination.</p>}
            {picked && fallback && (
              <button type="button" onClick={() => setPicked(null)} className="text-[11px] font-semibold text-primary hover:underline cursor-pointer">
                Back to the default ({displayTitle(fallback, attributes)})
              </button>
            )}
          </div>
        )}

        <div className="pt-2">
          <button type="button" disabled className="btn btn-md btn-primary w-full disabled:opacity-90 disabled:hover:bg-primary disabled:hover:shadow-none">
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden />
            <span>{level === 'out' && selected && !selected.allowBackorder ? 'Out of stock' : 'Preview Storefront Action'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
