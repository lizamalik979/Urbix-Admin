'use client';

import React, { useState, useEffect, useRef } from 'react';
import axios, { type AxiosResponse } from 'axios';
import { toast } from 'react-toastify';
import { useAdminAuth } from '../context/AdminAuthContext';
import { X, RefreshCw, ImagePlus, Trash2 } from 'lucide-react';
import { uploadProductImages } from '../lib/productImages';
import type { ApiError } from '../types';
import type { Category, CategoryApiResponse, CategoryDraft, CategoryPayload } from '../types/category';

/** The category image: an already-stored URL, a newly picked file (uploaded on save), or none. */
type CategoryImage = string | File | null;

export interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Full category to edit; null (or a draft without `_id`) to create. */
  category?: CategoryDraft | null;
  onSaved?: (saved: Category) => void;
  onSuccess?: (saved: Category) => void;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

/**
 * Utility helper to slugify strings in real-time
 */
const slugifyText = (text: string = ''): string => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export default function CategoryModal({
  isOpen,
  onClose,
  category = null,
  onSaved,
  onSuccess
}: CategoryModalProps) {
  const { backendUrl, token } = useAdminAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<CategoryImage>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isEditing = Boolean(category && category._id);

  // Sync state when drawer opens or category target changes
  useEffect(() => {
    if (isOpen) {
      if (category) {
        setName(category.name || '');
        setSlug(category.slug || '');
        setIsSlugManuallyEdited(Boolean(category.slug));
        setDescription(category.description || '');
        setImage(category.image || null);
      } else {
        setName('');
        setSlug('');
        setIsSlugManuallyEdited(false);
        setDescription('');
        setImage(null);
      }
      setErrorMsg('');
      setIsDragging(false);
    }
  }, [isOpen, category]);

  // Preview: stored URL as-is, picked file through an object URL
  useEffect(() => {
    if (!image) {
      setPreviewUrl('');
      return;
    }
    if (typeof image === 'string') {
      setPreviewUrl(image);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  // Handle escape key to close drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Real-time slug auto-generation as user types the name
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setName(val);
    if (!isSlugManuallyEdited) {
      setSlug(slugifyText(val));
    }
  };

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSlug(slugifyText(e.target.value));
    setIsSlugManuallyEdited(true);
  };

  const handleResetSlug = () => {
    setSlug(slugifyText(name));
    setIsSlugManuallyEdited(false);
  };

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setErrorMsg('Please choose a JPG, PNG, WEBP or AVIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMsg('Image must be 5 MB or smaller.');
      return;
    }
    setErrorMsg('');
    setImage(file);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    pickImage(e.target.files?.[0]);
    // Allow picking the same file again after removing it
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    pickImage(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Category name is required.');
      return;
    }

    const finalSlug = slug.trim() || slugifyText(name);
    if (!finalSlug) {
      setErrorMsg('A valid category URL is required.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg('');

      // A newly picked file goes to storage first; the category stores its public URL
      let imageUrl = typeof image === 'string' ? image : '';
      if (image instanceof File) {
        const uploaded = await uploadProductImages(backendUrl, token, [['image', image]]);
        imageUrl = uploaded.image;
      }

      const payload: CategoryPayload = {
        name: name.trim(),
        slug: finalSlug,
        description: description.trim(),
        image: imageUrl
      };

      let res: AxiosResponse<CategoryApiResponse<Category>>;
      if (isEditing) {
        res = await axios.put<CategoryApiResponse<Category>>(`${backendUrl}/api/v1/category/${category!._id}`, payload, {
          headers: token ? { token } : {}
        });
      } else {
        res = await axios.post<CategoryApiResponse<Category>>(`${backendUrl}/api/v1/category`, payload, {
          headers: token ? { token } : {}
        });
      }

      if (res.data.success) {
        const savedData = res.data.data;
        toast.success(
          isEditing ? `Category '${name}' updated successfully` : `Category '${name}' created successfully`
        );
        if (onSuccess) onSuccess(savedData);
        if (onSaved) onSaved(savedData);
        onClose();
      } else {
        setErrorMsg(res.data.message || 'Operation failed');
      }
    } catch (err) {
      const error = err as ApiError;
      const msg = error.response?.data?.message || error.message || 'Something went wrong';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const pickedFile = image instanceof File ? image : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-espresso/60 backdrop-blur-xs transition-opacity duration-200">
      {/* Click outside backdrop to close */}
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      {/* Slide-out Drawer Panel */}
      <div className="relative w-full max-w-lg h-full max-h-dvh bg-canvas text-ink border-l border-border shadow-luxury-xl flex flex-col justify-between overflow-hidden z-10 animate-in slide-in-from-right duration-300">
        {/* Drawer Header */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-border flex items-center justify-between gap-4 bg-surface shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary" />
              <h2 className="text-h3">
                {isEditing ? 'Edit Category' : 'Create New Category'}
              </h2>
            </div>
            <p className="text-body-sm mt-1">
              {isEditing
                ? 'Update the image, name, URL or description'
                : 'Add a product category to your catalog'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-icon shrink-0"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Form Body */}
        <form id="category-drawer-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {errorMsg && (
            <div className="form-alert">
              <span className="font-bold">&times;</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. Category Image */}
          <div>
            <label className="form-label block mb-2">Category Image</label>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(',')}
              onChange={handleFileInput}
              className="hidden"
            />

            {previewUrl ? (
              <div className="card flex items-center gap-3 sm:gap-4 p-3">
                <img
                  src={previewUrl}
                  alt={name ? `${name} category` : 'Category image'}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg object-cover border border-border bg-canvas shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink truncate">
                    {pickedFile ? pickedFile.name : 'Current image'}
                  </p>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    {pickedFile ? `${(pickedFile.size / 1024).toFixed(0)} KB · uploads when you save` : 'Saved with this category'}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-1 gap-y-1 sm:gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn btn-sm btn-ghost"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Replace</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImage(null)}
                      className="btn btn-sm btn-ghost text-status-danger dark:text-status-danger-soft"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-xl border-2 border-dashed text-center cursor-pointer transition group ${
                  isDragging
                    ? 'border-primary bg-primary-50 dark:bg-primary/10'
                    : 'border-border-subtle bg-surface hover:border-primary hover:bg-primary-50 dark:hover:bg-canvas-muted'
                }`}
              >
                <span className="w-11 h-11 rounded-full bg-canvas border border-border flex items-center justify-center text-ink-muted group-hover:text-primary transition">
                  <ImagePlus className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-ink">
                  <span className="text-primary dark:text-primary-300">Click to upload</span> or drag and drop
                </p>
                <p className="text-[11px] text-ink-muted">JPG, PNG, WEBP or AVIF · up to 5 MB · square works best</p>
              </div>
            )}
          </div>

          {/* 2. Category Name */}
          <div>
            <label className="form-label block mb-2">
              Category Name <span className="text-status-danger">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={handleNameChange}
              placeholder="e.g. Cold Beverages"
              className="form-input"
            />
          </div>

          {/* 3. Category URL (auto-generated from name, editable) */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2">
              <label className="form-label block">
                Category URL <span className="text-status-danger">*</span>
              </label>
              {isSlugManuallyEdited && (
                <button
                  type="button"
                  onClick={handleResetSlug}
                  className="text-xs text-primary dark:text-primary-300 underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Regenerate from name</span>
                </button>
              )}
            </div>
            <div className="relative flex items-center">
              <span className="absolute left-5 text-sm text-ink-faint font-mono select-none pointer-events-none">/</span>
              <input
                type="text"
                required
                value={slug}
                onChange={handleSlugChange}
                placeholder="cold-beverages"
                className="form-input pl-8 font-mono text-sm"
              />
            </div>
            <p className="form-hint mt-2">Filled in from the name. Lowercase letters, numbers and hyphens only.</p>
          </div>

          {/* 4. Description */}
          <div>
            <label className="form-label block mb-2">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A short line shown on the category page"
              className="form-input resize-none"
            />
          </div>
        </form>

        {/* Drawer Footer Actions */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-border bg-surface shrink-0 flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="btn btn-md btn-ghost"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="category-drawer-form"
            disabled={submitting}
            className="btn btn-md btn-primary"
          >
            {submitting && (
              <span className="w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            )}
            <span>
              {submitting
                ? pickedFile
                  ? 'Uploading...'
                  : 'Saving...'
                : isEditing
                  ? 'Update Category'
                  : 'Create Category'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
