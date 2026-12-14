'use client';

import React from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Copy, GripVertical, ImageIcon, Star, Trash2 } from 'lucide-react';
import type { VariantDraft } from '../../types/variant';
import {
  MAX_VARIANTS,
  displayTitle,
  namedAttributes,
  optionValue,
  priceSummary,
  stockState,
  variantStock,
} from '../../lib/variants/model';
import { visibleIssues } from '../../lib/variants/validation';
import { useVariantEditor } from './context';
import { formatMoney } from './fields';

export interface VariantRowHeaderProps {
  variant: VariantDraft;
  index: number;
  expanded: boolean;
  bodyId: string;
  onToggle: () => void;
  /** Drag handle: starts dragging the whole card. */
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}

const STATUS_PILL: Record<VariantDraft['status'], string> = {
  active: 'badge-success',
  draft: 'badge-warning',
  hidden: 'badge-neutral',
};

/**
 * The collapsed view of a variant: select box, drag handle, cover, title and option chips, status, default
 * badge, price, stock, an error dot, and the row actions.
 */
export default function VariantRowHeader({ variant, index, expanded, bodyId, onToggle, onDragStart, onDragEnd }: VariantRowHeaderProps) {
  const { state, dispatch, images, knownImages, currency, defaultPrice, productDiscount, productName, issues, showRequired, confirm, idPrefix } =
    useVariantEditor();
  const title = displayTitle(variant, state.attributes);
  // The name it is sold under: its own title, else the product's
  const shownName = variant.title.trim() || productName.trim() || title;
  const count = state.variants.length;
  const cover = images.find((img) => img.ref === variant.imageIds.find((r) => knownImages.has(r)));
  const price = priceSummary(variant, defaultPrice, productDiscount);
  const stock = variantStock(variant);
  const stockLevel = stockState(variant);
  const problems = visibleIssues(issues.byVariant[variant.id], showRequired);
  const checkboxId = `${idPrefix}-${variant.id}-select`;
  const move = (to: number) => dispatch({ type: 'move', id: variant.id, toIndex: to });

  const remove = () =>
    confirm({
      title: 'Delete this variant?',
      description: (
        <>
          <strong>{title}</strong> and everything entered for it will be removed. It won&apos;t be sold any more once you save.
        </>
      ),
      confirmLabel: 'Delete variant',
      variant: 'danger',
      onConfirm: () => dispatch({ type: 'remove', id: variant.id }),
    });

  return (
    <div className="flex flex-wrap md:flex-nowrap items-center gap-x-2.5 gap-y-2 p-2.5 sm:p-3">
      <div className="flex items-center gap-1.5 shrink-0">
        <input
          id={checkboxId}
          type="checkbox"
          checked={state.selectedIds.includes(variant.id)}
          onChange={() => dispatch({ type: 'toggleSelect', id: variant.id })}
          className="w-4 h-4 cursor-pointer"
        />
        <label htmlFor={checkboxId} className="sr-only">
          Select {title} for bulk editing
        </label>
        <button
          type="button"
          draggable
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onKeyDown={(e) => {
            // Index 0 is the product itself: nothing moves above it
            if (e.key === 'ArrowUp' && index > 1) {
              e.preventDefault();
              move(index - 1);
            } else if (e.key === 'ArrowDown' && index < count - 1) {
              e.preventDefault();
              move(index + 1);
            }
          }}
          aria-label={`Reorder ${title} (variant ${index + 1} of ${count}). Drag, or press the up and down arrow keys.`}
          title="Drag to reorder (or focus and use ↑ ↓)"
          className="p-1 rounded-md text-ink-faint hover:text-ink hover:bg-canvas-muted cursor-grab active:cursor-grabbing focus-ring"
        >
          <GripVertical className="w-4 h-4" aria-hidden />
        </button>
      </div>

      {/* Mouse users can click anywhere on the summary; the chevron button is the keyboard toggle */}
      <div onClick={onToggle} className="flex items-center gap-3 min-w-0 grow basis-[calc(100%-4rem)] md:basis-40 cursor-pointer select-none">
        <span className="relative w-11 h-11 shrink-0 rounded-md border border-border bg-surface overflow-hidden flex items-center justify-center">
          {cover ? <img src={cover.src} alt="" className="w-full h-full object-cover" /> : <ImageIcon className="w-4 h-4 text-ink-faint" aria-hidden />}
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 min-w-0">
            {problems.length > 0 && (
              <span className="w-2 h-2 shrink-0 rounded-full bg-status-danger" role="img" aria-label={`${problems.length} problem${problems.length === 1 ? '' : 's'}`} />
            )}
            <span className="text-sm font-semibold text-ink truncate" title={shownName}>
              {shownName}
            </span>
            {variant.isDefault && (
              <span className="badge badge-primary text-[10px] px-2 py-0 shrink-0">
                <Star className="w-2.5 h-2.5" aria-hidden />
                Default
              </span>
            )}
          </span>
          <span className="flex flex-wrap items-center gap-1 mt-1">
            <span className={`badge ${STATUS_PILL[variant.status]} text-[10px] px-2 py-0 capitalize`}>{variant.status}</span>
            {namedAttributes(state.attributes).map((a) => {
              const value = optionValue(variant, a.id);
              return (
                <span
                  key={a.id}
                  className={`text-[10px] px-1.5 py-0 rounded-full border ${value ? 'border-border text-ink-secondary bg-canvas' : 'border-dashed border-status-warning-border text-status-warning'}`}
                >
                  {value || `No ${a.name.trim()}`}
                </span>
              );
            })}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-3 sm:gap-4 shrink-0 text-xs order-last md:order-none pl-1 sm:pl-12 md:pl-0">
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
        <span
          className={`md:min-w-[64px] ${
            !variant.trackInventory ? 'text-ink-muted' : stockLevel === 'in' ? 'text-ink-secondary' : 'text-status-danger font-semibold'
          }`}
        >
          {variant.trackInventory ? `${stock} in stock` : 'Not tracked'}
        </span>
      </div>

      <div className="flex items-center gap-0.5 shrink-0 ml-auto md:ml-0 order-last md:order-none">
        <button type="button" onClick={() => move(index - 1)} disabled={index <= 1} aria-label={`Move ${title} up`} title="Move up" className="btn btn-icon btn-ghost p-1.5">
          <ArrowUp className="w-3.5 h-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => move(index + 1)}
          disabled={index === count - 1}
          aria-label={`Move ${title} down`}
          title="Move down"
          className="btn btn-icon btn-ghost p-1.5"
        >
          <ArrowDown className="w-3.5 h-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => dispatch({ type: 'duplicate', id: variant.id })}
          disabled={count >= MAX_VARIANTS}
          aria-label={`Duplicate ${title}`}
          title="Duplicate"
          className="btn btn-icon btn-ghost p-1.5"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={remove}
          aria-label={`Delete ${title}`}
          title="Delete"
          className="btn btn-icon btn-ghost p-1.5 text-status-danger hover:text-status-danger hover:bg-status-danger-bg"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={bodyId}
          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${title}`}
          className="btn btn-icon btn-ghost p-1.5"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </div>
    </div>
  );
}
