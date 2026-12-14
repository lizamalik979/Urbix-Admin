'use client';

import React from 'react';
import type { ProductAttribute, VariantImageLink, VariantPickerImage } from '../types/product';

export interface VariantImagePickerProps {
  attributes?: ProductAttribute[];
  images?: VariantPickerImage[];
  links?: VariantImageLink[];
  onChange: (links: VariantImageLink[]) => void;
}

/**
 * Lets the admin link each attribute value (e.g. Color = "Silver Gray") to one product image,
 * so the storefront swaps the photo when a shopper picks that option.
 *
 * images: [{ ref, src, label }] — ref is an existing image URL or "upload:<slot>" for a file not yet uploaded
 * links:  [{ attribute, value, image }] — image is one of the refs above
 */
const VariantImagePicker = ({ attributes = [], images = [], links = [], onChange }: VariantImagePickerProps) => {
  const usableAttributes = attributes.filter((a) => a.name?.trim() && a.values?.length > 0);
  if (usableAttributes.length === 0 || images.length === 0) return null;

  const imageRefs = new Set(images.map((img) => img.ref));
  const linkFor = (attribute: string, value: string): VariantImageLink | undefined =>
    links.find((l) => l.attribute === attribute && l.value === value && imageRefs.has(l.image));

  const setLink = (attribute: string, value: string, imageRef: string | null) => {
    const rest = links.filter((l) => !(l.attribute === attribute && l.value === value));
    onChange(imageRef ? [...rest, { attribute, value, image: imageRef }] : rest);
  };

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
        Pick which photo the storefront shows when a shopper selects each option. Leave blank to keep the current photo.
      </p>
      {usableAttributes.map((attr) => (
        <div key={attr.name} className="space-y-1.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            {attr.name.trim()}
          </span>
          {attr.values.map((value) => {
            const current = linkFor(attr.name.trim(), value);
            return (
              <div key={value} className="flex items-center gap-2 flex-wrap">
                <span className="min-w-24 text-xs font-medium text-neutral-950 dark:text-neutral-50">{value}</span>
                <button
                  type="button"
                  onClick={() => setLink(attr.name.trim(), value, null)}
                  className={`h-10 px-2 rounded-md border text-[10px] font-medium cursor-pointer transition ${
                    !current
                      ? 'border-primary bg-primary-50 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50'
                      : 'border-neutral-200 dark:border-neutral-850 text-neutral-500 hover:border-primary'
                  }`}
                >
                  None
                </button>
                {images.map((img) => {
                  const selected = current?.image === img.ref;
                  return (
                    <button
                      type="button"
                      key={img.ref}
                      title={img.label}
                      onClick={() => setLink(attr.name.trim(), value, img.ref)}
                      className={`w-10 h-10 rounded-md overflow-hidden border-2 cursor-pointer transition ${
                        selected ? 'border-primary ring-2 ring-primary/30' : 'border-transparent opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={img.src} alt={img.label} className="w-full h-full object-cover" />
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export default VariantImagePicker;
