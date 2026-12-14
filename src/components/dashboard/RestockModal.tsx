'use client';

import React, { useState } from 'react';
import { X, Package } from 'lucide-react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { Button } from '../ui';
import type { ApiError } from '../../types';
import type { DashboardProduct } from '../../types/dashboard';
import type { ProductVariant } from '../../types/product';

export interface RestockModalProps {
  product: DashboardProduct | null;
  isOpen: boolean;
  onClose: () => void;
  backendUrl: string;
  token: string;
  /** `variants` is set when the product's stock is kept per variant. */
  onSuccess?: (productId: string, newStock: number, variants?: ProductVariant[]) => void;
}

interface ProductUpdateResponse {
  success: boolean;
  message?: string;
}

export default function RestockModal({
  product,
  isOpen,
  onClose,
  backendUrl,
  token,
  onSuccess,
}: RestockModalProps) {
  const [addQty, setAddQty] = useState<number>(25);
  // Units to add per variant label, for products whose stock is kept per variant
  const [variantAdds, setVariantAdds] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  if (!isOpen || !product) return null;

  const variants = product.variants || [];
  const perVariant = variants.length > 0;
  const addFor = (label: string) => Math.max(0, Math.floor(Number(variantAdds[label]) || 0));
  const restocked: ProductVariant[] = variants.map((v) => ({ ...v, stock: (Number(v.stock) || 0) + addFor(v.label) }));
  const addedToVariants = variants.reduce((sum, v) => sum + addFor(v.label), 0);

  const currentStock = product.stock !== undefined ? product.stock : 0;
  const newStock = currentStock + (perVariant ? addedToVariants : Number(addQty || 0));

  const restockVariants = async () => {
    if (addedToVariants <= 0) {
      toast.error('Enter how many units to add to at least one variant');
      return;
    }
    try {
      setLoading(true);
      // Sending the full variant list replaces it, so it carries every variant's price, SKU and photos unchanged
      const res = await axios.post<ProductUpdateResponse>(
        `${backendUrl}/api/v1/product/update`,
        { id: product._id, variants: restocked },
        { headers: { token } }
      );
      if (res.data.success) {
        toast.success(`Restocked ${product.name}: stock is now ${newStock}`);
        if (onSuccess) onSuccess(product._id, newStock, restocked);
        setVariantAdds({});
        onClose();
      } else {
        toast.error(res.data.message || 'Restock failed');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || 'Restock failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRestock = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (perVariant) {
      await restockVariants();
      return;
    }
    if (addQty <= 0) {
      toast.error('Please enter a positive restock quantity');
      return;
    }

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('id', product._id);
      formData.append('name', product.name);
      // FormData stringifies non-Blob values; String() makes that explicit (undefined -> 'undefined' as before)
      formData.append('price', String(product.price));
      formData.append('category', String(product.category));
      formData.append('stock', String(newStock));
      formData.append('existingImages', JSON.stringify(product.image || []));
      formData.append('attributes', JSON.stringify(product.attributes || []));

      const res = await axios.post<ProductUpdateResponse>(`${backendUrl}/api/v1/product/update`, formData, {
        headers: { token },
      });

      if (res.data.success) {
        toast.success(`Restocked ${product.name}: stock is now ${newStock}`);
        if (onSuccess) onSuccess(product._id, newStock);
        onClose();
      } else {
        toast.error(res.data.message || 'Restock failed');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || 'Restock failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-espresso/60 backdrop-blur-xs" onClick={onClose} />
      <div className={`card relative shadow-luxury-xl ${perVariant ? "max-w-md" : "max-w-sm"} w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:p-6 space-y-5 z-10 animate-in`}>
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <Package className="w-5 h-5 text-primary shrink-0" />
            <h3 className="text-h3">Replenish Stock</h3>
          </div>
          <button
            onClick={onClose}
            className="btn btn-ghost btn-icon p-2 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <p className="text-h4 line-clamp-1">{product.name}</p>
          <p className="text-body-sm mt-0.5">
            Current stock: <strong className="font-semibold text-status-danger dark:text-status-danger-soft">{currentStock} units</strong>
          </p>
        </div>

        <form onSubmit={handleRestock} className="space-y-4">
          <div>
            <label className="form-label block mb-2">
              Select Preset Units:
            </label>
            <div className="segmented flex w-full">
              {[10, 25, 50, 100].map((preset) => (
                <button
                  type="button"
                  key={preset}
                  onClick={() =>
                    perVariant
                      ? setVariantAdds(Object.fromEntries(variants.map((v) => [v.label, preset])))
                      : setAddQty(preset)
                  }
                  className={`segmented-item px-2 py-1.5 text-[13px] ${
                    !perVariant && addQty === preset
                      ? 'segmented-item-active'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  +{preset}
                </button>
              ))}
            </div>
            {perVariant ? (
              <div className="mt-3 space-y-1.5 max-h-60 overflow-y-auto pr-1">
                <p className="text-xs text-ink-muted">Presets add to every variant. Units to add per variant:</p>
                {variants.map((v) => (
                  <label key={v.label} className="flex items-center gap-2 text-xs">
                    <span className="flex-1 min-w-0 truncate font-medium text-ink" title={v.label}>{v.label}</span>
                    <span className={`shrink-0 ${Number(v.stock) <= 0 ? 'text-status-danger' : 'text-ink-muted'}`}>{v.stock} now</span>
                    <input
                      type="number"
                      min="0"
                      value={variantAdds[v.label] ?? ''}
                      onChange={(e) => setVariantAdds((prev) => ({ ...prev, [v.label]: Number(e.target.value) }))}
                      placeholder="0"
                      aria-label={`Units to add to ${v.label}`}
                      className="form-input form-input-sm w-20 px-3 text-xs"
                    />
                  </label>
                ))}
              </div>
            ) : (
              <input
                type="number"
                min="1"
                value={addQty}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAddQty(Number(e.target.value))}
                className="form-input mt-3"
                placeholder="Or enter custom units"
                required
              />
            )}
          </div>

          <div className="bg-status-success-bg dark:bg-status-success-deep px-4 py-3 rounded-lg border border-status-success-border dark:border-status-success-deep text-[13px] text-status-success dark:text-status-success-soft flex justify-between gap-3">
            <span>Projected Inventory:</span>
            <strong className="font-heading font-semibold">{newStock} units</strong>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-4 border-t border-border">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={loading}
            >
              Confirm Restock
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
