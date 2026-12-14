'use client';

import React, { useState } from 'react';
import { ChevronLeft, ImagePlus, Plus, X } from 'lucide-react';
import type { VariantPickerImage } from '../../types/product';
import { FieldMessage } from './fields';

export interface ImagePickerProps {
  id: string;
  /** Which variant this is for (used in the accessible names). */
  variantName: string;
  /** Every image a variant can show: the product's, and photos uploaded for single variants. */
  images: VariantPickerImage[];
  /** This variant's photos, in order; the first is the cover. */
  selected: string[];
  onChange: (selected: string[]) => void;
  /** Files picked with "Add photos": they become this variant's photos (not the product's). */
  onUpload: (files: FileList) => void;
  error?: string;
}

/**
 * A variant's own photos: as many as needed, uploaded several at once with "Add photos" (or dropped on the
 * grid), reordered by dragging or with the ◀ button, removed with ×. The first is the cover. Below, the
 * product's photos can be added too.
 */
export default function ImagePicker({ id, variantName, images, selected, onChange, onUpload, error }: ImagePickerProps) {
  const [dragRef, setDragRef] = useState<string | null>(null);
  const [overRef, setOverRef] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const byRef = new Map(images.map((img) => [img.ref, img]));
  const picked = selected.filter((ref) => byRef.has(ref));
  const productPhotos = images.filter((img) => img.source !== 'variant' && !picked.includes(img.ref));

  const remove = (ref: string) => onChange(picked.filter((r) => r !== ref));
  const moveTo = (ref: string, to: number) => {
    const next = picked.filter((r) => r !== ref);
    next.splice(Math.max(0, Math.min(next.length, to)), 0, ref);
    onChange(next);
  };
  const endDrag = () => {
    setDragRef(null);
    setOverRef(null);
  };

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <span className="text-xs font-medium text-ink-muted">Photos of this variant</span>
        {picked.length > 0 && (
          <span className="text-[11px] font-semibold text-primary dark:text-primary-300">
            {picked.length} photo{picked.length === 1 ? '' : 's'}
          </span>
        )}
      </div>
      <p id={`${id}-hint`} className="text-xs text-ink-faint mb-3">
        {picked.length === 0
          ? 'Add as many photos as you like; you can pick several files at once. The first is the cover.'
          : picked.length === 1
            ? 'This is the cover. Add more photos to show other angles.'
            : '#1 is the cover · drag to reorder · × to remove'}
      </p>

      {/* This variant's photos, then the "Add photos" tile (files can also be dropped on the grid) */}
      <div
        role="group"
        aria-label={`Photos of ${variantName}`}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        onDragOver={(e) => {
          if (dragRef || !e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          setDropping(true);
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={(e) => {
          if (dragRef || !e.dataTransfer.files.length) return;
          e.preventDefault();
          setDropping(false);
          onUpload(e.dataTransfer.files);
        }}
        className={`grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3 rounded-lg transition ${dropping ? 'ring-2 ring-primary/40 bg-primary-50/50' : ''}`}
      >
        {picked.map((ref, position) => {
          const img = byRef.get(ref)!;
          return (
            <div
              key={ref}
              draggable
              onDragStart={(e) => {
                setDragRef(ref);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                if (!dragRef) return;
                e.preventDefault();
                setOverRef(ref);
              }}
              onDrop={(e) => {
                if (!dragRef) return;
                e.preventDefault();
                e.stopPropagation();
                moveTo(dragRef, position);
                endDrag();
              }}
              onDragEnd={endDrag}
              className={`relative aspect-square rounded-lg overflow-hidden border-2 border-primary bg-canvas shadow-luxury-sm cursor-grab active:cursor-grabbing transition ${
                overRef === ref && dragRef !== ref ? 'ring-4 ring-primary/40' : ''
              } ${dragRef === ref ? 'opacity-40' : ''}`}
            >
              <img src={img.src} alt={`${variantName}, photo ${position + 1}`} draggable={false} className="w-full h-full object-cover" />
              <span className="absolute top-1.5 left-1.5 min-w-6 h-6 px-1.5 rounded-full bg-primary text-primary-foreground text-xs leading-6 font-heading font-semibold text-center pointer-events-none shadow-toggle">
                {position + 1}
              </span>
              <button
                type="button"
                onClick={() => remove(ref)}
                aria-label={`Remove photo ${position + 1} from ${variantName}`}
                title="Remove"
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-surface/90 hover:bg-status-danger hover:text-white text-ink flex items-center justify-center shadow-toggle cursor-pointer transition"
              >
                <X className="w-3.5 h-3.5" aria-hidden />
              </button>
              {position > 0 && (
                <button
                  type="button"
                  onClick={() => moveTo(ref, position - 1)}
                  aria-label={`Move photo ${position + 1} earlier`}
                  title="Move earlier"
                  className="absolute bottom-1.5 left-1.5 w-6 h-6 rounded-full bg-surface/90 text-ink flex items-center justify-center shadow-toggle cursor-pointer hover:bg-surface"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden />
                </button>
              )}
              {position === 0 && (
                <span className="absolute bottom-0 inset-x-0 py-0.5 bg-primary/90 text-primary-foreground text-[10px] font-semibold uppercase tracking-wide text-center pointer-events-none">
                  Cover
                </span>
              )}
            </div>
          );
        })}

        {/* `relative` keeps the sr-only (absolute) input inside the tile; without it the input sits outside the
            scrolling <main>, and focusing it on click scrolls the whole window, blanking the screen. */}
        <label
          htmlFor={`${id}-upload`}
          title="Pick one or more photos for this variant"
          className="relative aspect-square rounded-lg border-2 border-dashed border-border hover:border-primary bg-canvas hover:bg-primary-50 dark:hover:bg-canvas-muted flex flex-col items-center justify-center gap-1.5 text-center px-2 cursor-pointer transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/30"
        >
          <span className="w-8 h-8 rounded-full bg-primary-50 dark:bg-primary/15 flex items-center justify-center">
            <ImagePlus className="w-4 h-4 text-primary" aria-hidden />
          </span>
          <span className="text-xs font-semibold text-ink-secondary">{picked.length === 0 ? 'Add photos' : 'Add more'}</span>
          <input
            id={`${id}-upload`}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              if (e.target.files?.length) onUpload(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      <FieldMessage id={id} error={error} />

      {/* The product's photos, to reuse for this variant */}
      {productPhotos.length > 0 && (
        <div className="mt-4 pt-3 border-t border-border">
          <p className="text-[11px] font-medium text-ink-muted mb-2">Or use a product photo</p>
          <div className="flex flex-wrap gap-2">
            {productPhotos.map((img) => (
              <button
                key={img.ref}
                type="button"
                onClick={() => onChange([...picked, img.ref])}
                aria-label={`Add ${img.label} to ${variantName}`}
                title={`Add ${img.label}`}
                className="group relative w-14 h-14 rounded-md overflow-hidden border border-border hover:border-primary bg-canvas cursor-pointer focus-ring"
              >
                <img src={img.src} alt="" draggable={false} className="w-full h-full object-cover" />
                <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 flex items-center justify-center transition">
                  <Plus className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition" aria-hidden />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
