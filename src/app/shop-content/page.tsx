'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ExternalLink, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { uploadProductImages } from '../../lib/productImages';
import { Button, Card, CardBody, CardHeader, Input, PageHeader, Skeleton } from '../../components/ui';
import type { ApiError } from '../../types';

/** Limits match the backend's content controller. */
const TITLE_MAX = 120;
const EYEBROW_MAX = 60;
const DESCRIPTION_MAX = 2000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

const STOREFRONT_URL = (process.env.NEXT_PUBLIC_STORE_URL || 'http://localhost:5173').replace(/\/+$/, '');

interface Banner {
  eyebrow?: string;
  title?: string;
  description?: string;
  image?: string;
}

interface ContentResponse {
  success: boolean;
  message?: string;
  data?: { banner?: Banner | null };
}

/**
 * Storefront copy the admin manages. For now: the banner at the top of the "All Products" page
 * (GET/PUT /api/v1/content/product-listing). Category pages use each category's own name, description and image.
 */
export default function ShopContentPage() {
  const { backendUrl, token } = useAdminAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [eyebrow, setEyebrow] = useState('');
  const [title, setTitle] = useState('All Products');
  const [description, setDescription] = useState('');
  // A stored URL, a newly picked file (uploaded on save), or none
  const [image, setImage] = useState<string | File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get<ContentResponse>(`${backendUrl}/api/v1/content/product-listing`);
      const banner = res.data.data?.banner;
      if (banner) {
        setEyebrow(banner.eyebrow ?? '');
        setTitle(banner.title || 'All Products');
        setDescription(banner.description ?? '');
        setImage(banner.image || null);
      }
    } catch (err) {
      const e = err as ApiError;
      // 404: nothing saved yet, so the form starts empty
      if (e.response?.status !== 404) {
        toast.error(e.response?.data?.message || e.message || 'Could not load shop content');
      }
    } finally {
      setLoading(false);
    }
  }, [backendUrl]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (image instanceof File) {
      const url = URL.createObjectURL(image);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(image);
  }, [image]);

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setError('Please choose a JPG, PNG, WEBP or AVIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setImage(file);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('A title is required.');
      return;
    }
    try {
      setSaving(true);
      setError('');
      let imageUrl = typeof image === 'string' ? image : '';
      if (image instanceof File) {
        imageUrl = (await uploadProductImages(backendUrl, token, [['image', image]])).image;
      }
      const res = await axios.put<ContentResponse>(
        `${backendUrl}/api/v1/content/product-listing`,
        { banner: { eyebrow: eyebrow.trim(), title: title.trim(), description: description.trim(), image: imageUrl } },
        { headers: token ? { token } : {} }
      );
      if (!res.data.success) throw new Error(res.data.message || 'Save failed');
      setImage(imageUrl || null);
      toast.success('Banner saved. The storefront shows it within a few minutes.');
    } catch (err) {
      const e = err as ApiError;
      setError(e.response?.data?.message || e.message || 'Could not save the banner');
    } finally {
      setSaving(false);
    }
  };

  const paragraphs = description.split(/\n\s*\n/).filter((p) => p.trim()).length;

  return (
    <div className="space-y-6 pb-12 max-w-4xl mx-auto">
      <PageHeader
        title="Shop content"
        subtitle="Copy and imagery shown on the storefront."
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Shop content' }]}
        actions={
          <a href={`${STOREFRONT_URL}/products`} target="_blank" rel="noreferrer" className="btn btn-sm btn-ghost">
            View page <ExternalLink className="w-3.5 h-3.5" />
          </a>
        }
      />

      <Card>
        <CardHeader>
          <div>
            <h2 className="text-h3">“All Products” banner</h2>
            <p className="text-body-sm mt-1">The banner at the top of the product listing page.</p>
          </div>
        </CardHeader>
        <CardBody>
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {error && (
                <div className="form-alert" role="alert">
                  <span className="font-bold">&times;</span>
                  <span>{error}</span>
                </div>
              )}

              <Input
                id="banner-eyebrow"
                label="Eyebrow"
                value={eyebrow}
                maxLength={EYEBROW_MAX}
                onChange={(e) => setEyebrow(e.target.value)}
                placeholder="e.g. Shop URBIX"
                hint="Optional short label above the title."
              />

              <Input
                id="banner-title"
                label="Title"
                required
                value={title}
                maxLength={TITLE_MAX}
                onChange={(e) => setTitle(e.target.value)}
              />

              <div className="flex flex-col gap-1.5">
                <label htmlFor="banner-description" className="form-label">
                  Shop description
                </label>
                <textarea
                  id="banner-description"
                  value={description}
                  maxLength={DESCRIPTION_MAX}
                  rows={9}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell shoppers what your shop offers: what you sell, where it comes from, what makes it different, and delivery or quality promises."
                  className="form-input"
                />
                <p className="form-hint flex justify-between gap-4">
                  <span>Leave a blank line between paragraphs. {paragraphs > 0 && `${paragraphs} paragraph${paragraphs === 1 ? '' : 's'}.`}</span>
                  <span>
                    {description.length}/{DESCRIPTION_MAX}
                  </span>
                </p>
              </div>

              <div>
                <span className="form-label block mb-2">Banner image</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES.join(',')}
                  onChange={(e) => {
                    pickImage(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                {previewUrl ? (
                  <div className="card flex items-center gap-4 p-3">
                    <img
                      src={previewUrl}
                      alt="Banner"
                      className="w-40 h-24 rounded-lg object-cover border border-border bg-canvas shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink truncate">
                        {image instanceof File ? image.name : 'Current image'}
                      </p>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        {image instanceof File ? `${(image.size / 1024).toFixed(0)} KB · uploads when you save` : 'Shown on the right of the banner'}
                      </p>
                      <div className="flex items-center gap-2 mt-3">
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-sm btn-ghost">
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
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-xl border-2 border-dashed border-border-subtle bg-surface hover:border-primary hover:bg-primary-50 dark:hover:bg-canvas-muted text-center transition group"
                  >
                    <span className="w-11 h-11 rounded-full bg-canvas border border-border flex items-center justify-center text-ink-muted group-hover:text-primary transition">
                      <ImagePlus className="w-5 h-5" />
                    </span>
                    <span className="text-sm font-semibold text-primary dark:text-primary-300">Upload an image</span>
                    <span className="text-[11px] text-ink-muted">Optional · JPG, PNG, WEBP or AVIF · up to 5 MB · wide works best</span>
                  </button>
                )}
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="primary" loading={saving} disabled={saving}>
                  Save banner
                </Button>
              </div>
            </form>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
