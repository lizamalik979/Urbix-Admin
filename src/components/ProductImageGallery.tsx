'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, ImagePlus, Plus, Star, X } from 'lucide-react';
import type { GalleryImage } from '../types/product';

export interface ProductImageGalleryProps {
  images: GalleryImage[];
  onChange: (images: GalleryImage[]) => void;
  /** Prefix for the hidden file input's id. */
  id?: string;
}

let nextId = 0;
const newGalleryId = () => `img${Date.now().toString(36)}${(nextId++).toString(36)}`;

/** Wraps already-stored image URLs as gallery items. */
export function galleryFromUrls(urls: string[]): GalleryImage[] {
  return urls.map((url) => ({ id: newGalleryId(), kind: 'existing', url }));
}

/** Gallery items for picked files (uploaded when the product is saved). Non-image files are skipped. */
export function galleryItemsFromFiles(files: FileList | File[]): GalleryImage[] {
  return Array.from(files)
    .filter((f) => f.type.startsWith('image/'))
    .map((file) => ({ id: newGalleryId(), kind: 'new', file, previewUrl: URL.createObjectURL(file) }));
}

/** URL to render a gallery item: the stored URL, or the `blob:` preview of a picked file. */
export const galleryImageSrc = (img: GalleryImage) => (img.kind === 'existing' ? img.url : img.previewUrl);

/** The ref the variant image picker stores: an existing URL, or `upload:<id>` for a file not yet uploaded. */
export const galleryImageRef = (img: GalleryImage) => (img.kind === 'existing' ? img.url : `upload:${img.id}`);

/**
 * Ordered product image gallery with no fixed number of slots. The first image is the cover.
 * Images can be added with the "+" tile (several at once) or by dropping files on the gallery,
 * reordered by dragging or with the arrow buttons, previewed full size, and removed.
 */
export default function ProductImageGallery({ images, onChange, id = 'product-images' }: ProductImageGalleryProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [fileDragOver, setFileDragOver] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Revoke blob previews of picked files once they leave the gallery (removed, or the form was reset)
  const previousRef = useRef<GalleryImage[]>([]);
  useEffect(() => {
    const current = new Set(images.map((img) => img.id));
    previousRef.current.forEach((img) => {
      if (img.kind === 'new' && !current.has(img.id)) URL.revokeObjectURL(img.previewUrl);
    });
    previousRef.current = images;
  }, [images]);
  useEffect(
    () => () =>
      previousRef.current.forEach((img) => img.kind === 'new' && URL.revokeObjectURL(img.previewUrl)),
    []
  );

  const addFiles = useCallback(
    (files: FileList | File[]) => {
      const picked = galleryItemsFromFiles(files);
      if (picked.length === 0) return;
      onChange([...images, ...picked]);
    },
    [images, onChange]
  );

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= images.length) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const remove = (index: number) => onChange(images.filter((_, i) => i !== index));

  // Lightbox keyboard controls
  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') setLightboxIndex((i) => (i === null ? i : (i + 1) % images.length));
      if (e.key === 'ArrowLeft') setLightboxIndex((i) => (i === null ? i : (i - 1 + images.length) % images.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, images.length]);

  // Close the lightbox if its image was removed
  useEffect(() => {
    if (lightboxIndex !== null && lightboxIndex >= images.length) setLightboxIndex(null);
  }, [images.length, lightboxIndex]);

  const isFileDrag = (e: React.DragEvent) => dragIndex === null && Array.from(e.dataTransfer.types).includes('Files');

  const lightboxImage = lightboxIndex !== null ? images[lightboxIndex] : undefined;

  return (
    <div
      onDragOver={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        setFileDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFileDragOver(false);
      }}
      onDrop={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        setFileDragOver(false);
        addFiles(e.dataTransfer.files);
      }}
      className={`rounded-xl transition ${fileDragOver ? 'ring-2 ring-primary ring-offset-4 ring-offset-surface' : ''}`}
    >
      <input
        ref={inputRef}
        id={`${id}-input`}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          // Allow picking the same file again later
          e.target.value = '';
        }}
      />

      {images.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full py-10 px-4 border-2 border-dashed border-border-subtle hover:border-primary rounded-xl bg-canvas hover:bg-primary-50 dark:hover:bg-canvas-muted flex flex-col items-center justify-center gap-2 cursor-pointer transition group"
        >
          <span className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition">
            <ImagePlus className="w-6 h-6" />
          </span>
          <span className="text-sm font-semibold text-ink">Add product images</span>
          <span className="text-xs text-ink-muted">Click to choose files or drop them here. You can select several at once.</span>
        </button>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-3">
          {images.map((img, index) => (
            <div
              key={img.id}
              draggable
              onDragStart={(e) => {
                setDragIndex(index);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                if (dragIndex === null) return;
                e.preventDefault();
                setDropIndex(index);
              }}
              onDrop={(e) => {
                if (dragIndex === null) return;
                e.preventDefault();
                move(dragIndex, index);
                setDragIndex(null);
                setDropIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDropIndex(null);
              }}
              className={`relative aspect-square rounded-lg overflow-hidden border bg-canvas group cursor-grab active:cursor-grabbing transition ${
                dropIndex === index && dragIndex !== index
                  ? 'border-primary ring-2 ring-primary/40'
                  : 'border-border hover:border-primary/60'
              } ${dragIndex === index ? 'opacity-40' : ''}`}
            >
              <img
                src={galleryImageSrc(img)}
                alt={`Product image ${index + 1}`}
                draggable={false}
                className="w-full h-full object-cover"
              />

              {/* Position / cover badge */}
              <span
                className={`absolute top-1.5 left-1.5 text-[10px] font-heading font-semibold px-2 py-0.5 rounded-full pointer-events-none ${
                  index === 0 ? 'bg-primary text-primary-foreground' : 'bg-espresso/60 text-white'
                }`}
              >
                {index === 0 ? 'Cover' : `#${index + 1}`}
              </span>
              {img.kind === 'new' && (
                <span className="absolute top-8 left-1.5 pointer-fine:top-auto pointer-fine:bottom-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-status-success text-white pointer-events-none pointer-fine:group-hover:opacity-0 transition">
                  New
                </span>
              )}

              {/* Remove */}
              <button
                type="button"
                onClick={() => remove(index)}
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-status-danger hover:bg-status-danger/90 text-white flex items-center justify-center shadow-toggle cursor-pointer"
                title="Remove image"
                aria-label={`Remove image ${index + 1}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Hover toolbar */}
              <div className="absolute inset-x-1.5 bottom-1.5 flex flex-wrap-reverse items-center justify-between gap-1 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus-within:opacity-100 transition">
                <div className="flex items-center gap-1">
                  <ToolbarButton label="Move left" disabled={index === 0} onClick={() => move(index, index - 1)}>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </ToolbarButton>
                  <ToolbarButton
                    label="Move right"
                    disabled={index === images.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </ToolbarButton>
                </div>
                <div className="flex items-center gap-1 ml-auto">
                  {index !== 0 && (
                    <ToolbarButton label="Set as cover" onClick={() => move(index, 0)}>
                      <Star className="w-3.5 h-3.5" />
                    </ToolbarButton>
                  )}
                  <ToolbarButton label="View full size" onClick={() => setLightboxIndex(index)}>
                    <Expand className="w-3.5 h-3.5" />
                  </ToolbarButton>
                </div>
              </div>
            </div>
          ))}

          {/* "+" tile: add any number of images */}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="aspect-square rounded-lg border-2 border-dashed border-border-subtle hover:border-primary bg-canvas hover:bg-primary-50 dark:hover:bg-canvas-muted flex flex-col items-center justify-center gap-1.5 cursor-pointer transition group"
            title="Add more images"
            aria-label="Add more images"
          >
            <span className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition">
              <Plus className="w-5 h-5" />
            </span>
            <span className="text-xs font-semibold text-ink-muted group-hover:text-primary">Add images</span>
          </button>
        </div>
      )}

      {images.length > 0 && (
        <p className="text-xs text-ink-muted mt-3">
          {images.length} image{images.length === 1 ? '' : 's'} · Drag to reorder, or drop files here to add more. The first
          image is the cover shown in the catalog.
        </p>
      )}

      {/* Lightbox */}
      {lightboxImage && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-espresso/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div className="relative max-w-4xl w-full flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <div className="w-full flex items-center justify-between text-white text-sm">
              <span className="font-heading font-semibold">
                Image {lightboxIndex + 1} of {images.length}
                {lightboxIndex === 0 && ' · Cover'}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative w-full flex items-center justify-center">
              <img
                src={galleryImageSrc(lightboxImage)}
                alt={`Product image ${lightboxIndex + 1}`}
                className="max-h-[calc(100dvh-6rem)] sm:max-h-[75vh] max-w-full object-contain rounded-lg shadow-luxury-xl bg-surface"
              />
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex((lightboxIndex - 1 + images.length) % images.length)}
                    className="absolute left-1 sm:left-2 w-10 h-10 rounded-full bg-surface/90 hover:bg-surface text-ink flex items-center justify-center shadow-toggle cursor-pointer"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex((lightboxIndex + 1) % images.length)}
                    className="absolute right-1 sm:right-2 w-10 h-10 rounded-full bg-surface/90 hover:bg-surface text-ink flex items-center justify-center shadow-toggle cursor-pointer"
                    aria-label="Next image"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToolbarButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="w-7 h-7 rounded-full bg-surface/90 hover:bg-surface text-ink flex items-center justify-center shadow-toggle cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
    >
      {children}
    </button>
  );
}
