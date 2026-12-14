'use client';

import React, { useState, useEffect } from 'react';
import type { StaticImageData } from 'next/image';

/** Current slot value: a picked File/Blob, an existing image URL, or empty (`false`/`null`/`undefined`). */
export type ImageUploadValue = File | Blob | string | false | null | undefined;

export interface ImageUploadWithZoomProps {
  id: string;
  file?: ImageUploadValue;
  onChange: (file: File) => void;
  onRemove?: () => void;
  label?: string;
  /** Placeholder icon: a URL or a static image import. */
  placeholderSrc?: string | StaticImageData;
  index?: number;
}

const getImageSrc = (img: string | StaticImageData): string => (typeof img === 'object' && img?.src ? img.src : (img as string));

export default function ImageUploadWithZoom({
  id,
  file,
  onChange,
  onRemove,
  label = 'Upload Image',
  placeholderSrc,
  index = 0,
}: ImageUploadWithZoomProps) {
  const [previewUrl, setPreviewUrl] = useState('');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxScale, setLightboxScale] = useState(1);

  // Generate object URL for uploaded File or string URL
  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }

    if (typeof file === 'string') {
      setPreviewUrl(file);
      return;
    }

    if (file instanceof File || file instanceof Blob) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);

      return () => {
        URL.revokeObjectURL(url);
      };
    }
  }, [file]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      onChange(selected);
    }
  };

  // Close lightbox on escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && lightboxOpen) {
        setLightboxOpen(false);
        setLightboxScale(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen]);

  // Formatted file size string (only File/Blob values carry a size; URL strings do not)
  const fileSizeString =
    file && typeof file !== 'string' && file.size
      ? `${(file.size / 1024).toFixed(1)} KB`
      : '';

  // Only File values carry a name; URL strings and bare Blobs do not
  const fileName = typeof file === 'object' && file && 'name' in file ? file.name : undefined;

  return (
    <div className="relative inline-block select-none">
      <input
        type="file"
        id={id}
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* THUMBNAIL CONTAINER */}
      {!previewUrl ? (
        // EMPTY STATE: Upload trigger
        <label
          htmlFor={id}
          className="w-20 h-20 sm:w-24 sm:h-24 border-2 border-dashed border-border-subtle hover:border-primary rounded-lg flex flex-col items-center justify-center cursor-pointer bg-canvas hover:bg-primary-50 dark:hover:bg-canvas-muted transition group"
          title={`Click to upload ${label}`}
        >
          {placeholderSrc ? (
            <img
              src={getImageSrc(placeholderSrc)}
              alt="Upload"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain opacity-60 group-hover:opacity-90 group-hover:scale-110 transition duration-200"
            />
          ) : (
            <svg
              className="w-7 h-7 text-ink-faint group-hover:text-primary group-hover:scale-110 transition duration-200"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          )}
          <span className="text-[11px] text-ink-muted font-semibold mt-1 group-hover:text-primary">
            Upload
          </span>
        </label>
      ) : (
        // UPLOADED STATE: Image with controls
        <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-lg border border-border hover:border-primary/60 overflow-hidden group bg-surface transition duration-150">
          {/* Main Thumbnail Image */}
          <img
            src={previewUrl}
            alt={fileName || label}
            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
          />

          {/* Action Overlay: Expand Full Screen (Eye) */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setLightboxOpen(true);
            }}
            className="absolute bottom-1 left-1 bg-surface/90 hover:bg-surface text-ink p-1.5 rounded-full shadow-toggle pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus-visible:opacity-100 transition cursor-pointer z-10"
            title="Click to view enlarged full image"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </button>

          {/* Action Overlay: Replace / Change Image */}
          <label
            htmlFor={id}
            className="absolute bottom-1 right-1 bg-surface/90 hover:bg-surface text-ink p-1.5 rounded-full shadow-toggle pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus-visible:opacity-100 transition cursor-pointer z-10"
            title="Change image file"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </label>

          {/* Action Overlay: Remove Image */}
          {onRemove && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRemove();
              }}
              className="absolute top-1 right-1 bg-status-danger hover:bg-status-danger/90 text-white w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shadow-toggle cursor-pointer z-10"
              title="Remove this image"
            >
              &times;
            </button>
          )}

          {/* Slot Number Badge */}
          <div className="absolute top-1 left-1 bg-espresso/60 text-white text-[10px] px-1.5 py-0.5 rounded-full font-heading font-semibold pointer-events-none">
            #{index + 1}
          </div>
        </div>
      )}

      {/* FULL-SIZE LIGHTBOX MODAL (Click to View Full Size) */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-espresso/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            setLightboxOpen(false);
            setLightboxScale(1);
          }}
        >
          <div
            className="bg-surface text-ink border border-border rounded-xl shadow-luxury-xl max-w-3xl w-full max-h-[calc(100dvh-2rem)] sm:max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Lightbox Header */}
            <div className="bg-tertiary text-tertiary-foreground px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-heading text-sm font-semibold text-white">
                  Image Preview: {fileName || `Slot #${index + 1}`}
                </span>
                {fileSizeString && (
                  <span className="text-[11px] font-semibold bg-white/10 text-white/70 px-2.5 py-0.5 rounded-full">
                    {fileSizeString}
                  </span>
                )}
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLightboxScale((prev) => Math.min(3, prev + 0.25))}
                  className="btn btn-xs bg-white/10 hover:bg-white/20 text-white"
                  title="Zoom In"
                >
                  + Zoom In
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxScale((prev) => Math.max(0.5, prev - 0.25))}
                  className="btn btn-xs bg-white/10 hover:bg-white/20 text-white"
                  title="Zoom Out"
                >
                  - Zoom Out
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxScale(1)}
                  className="btn btn-xs bg-white/10 hover:bg-white/20 text-white"
                  title="Reset Zoom"
                >
                  Reset ({Math.round(lightboxScale * 100)}%)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLightboxOpen(false);
                    setLightboxScale(1);
                  }}
                  className="btn btn-icon w-8 h-8 p-0 text-white/60 hover:text-white hover:bg-white/10 text-xl font-bold"
                  title="Close (Esc)"
                >
                  &times;
                </button>
              </div>
            </div>

            {/* Lightbox Image Stage */}
            <div className="flex-1 overflow-auto p-3 sm:p-4 flex items-center justify-center bg-canvas min-h-[200px] sm:min-h-[350px]">
              <img
                src={previewUrl}
                alt={fileName || 'Full preview'}
                className="max-h-[60dvh] sm:max-h-[70vh] max-w-full object-contain rounded-lg transition-transform duration-200 shadow-luxury-md"
                style={{ transform: `scale(${lightboxScale})` }}
              />
            </div>

            {/* Lightbox Footer */}
            <div className="bg-surface border-t border-border px-4 sm:px-5 py-3 flex flex-wrap justify-between items-center gap-3 text-xs text-ink-muted shrink-0">
              <span>Use zoom buttons or mouse wheel to inspect image quality</span>
              <button
                type="button"
                onClick={() => {
                  setLightboxOpen(false);
                  setLightboxScale(1);
                }}
                className="btn btn-sm btn-tertiary"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
