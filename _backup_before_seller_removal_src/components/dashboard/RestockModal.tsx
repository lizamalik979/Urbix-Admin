'use client';

import React, { useState } from 'react';
import { X, Package } from 'lucide-react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { Button } from '../ui';
import type { ApiError } from '../../types';
import type { DashboardProduct } from '../../types/dashboard';

export interface RestockModalProps {
  product: DashboardProduct | null;
  isOpen: boolean;
  onClose: () => void;
  backendUrl: string;
  token: string;
  onSuccess?: (productId: string, newStock: number) => void;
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
  const [loading, setLoading] = useState(false);

  if (!isOpen || !product) return null;

  const currentStock = product.stock !== undefined ? product.stock : 0;
  const newStock = currentStock + Number(addQty || 0);

  const handleRestock = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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
      formData.append('subCategory', String(product.subCategory));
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
      <div className="fixed inset-0 bg-neutral-950/50 backdrop-blur-xs" onClick={onClose} />
      <div className="relative bg-neutral-50 rounded-xl shadow-2xl border border-neutral-200 max-w-sm w-full p-6 space-y-4 z-10 animate-fadeIn">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-primary" />
            <h3 className="font-serif text-base font-medium text-neutral-950">Replenish Stock</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-neutral-500 hover:text-neutral-950 rounded-full hover:bg-neutral-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <p className="text-xs font-serif font-medium text-neutral-950 line-clamp-1">{product.name}</p>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Current stock: <strong className="text-status-danger">{currentStock} units</strong>
          </p>
        </div>

        <form onSubmit={handleRestock} className="space-y-4">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
              Select Preset Units:
            </label>
            <div className="flex items-center gap-2">
              {[10, 25, 50, 100].map((preset) => (
                <button
                  type="button"
                  key={preset}
                  onClick={() => setAddQty(preset)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-xs border transition cursor-pointer ${
                    addQty === preset
                      ? 'bg-neutral-950 text-neutral-50 border-neutral-950'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  +{preset}
                </button>
              ))}
            </div>
            <input
              type="number"
              min="1"
              value={addQty}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAddQty(Number(e.target.value))}
              className="mt-2.5 w-full text-xs px-3 py-2 bg-white border border-neutral-200 rounded-md focus:border-primary outline-none text-neutral-950"
              placeholder="Or enter custom units"
              required
            />
          </div>

          <div className="bg-status-success-bg p-3 rounded-md border border-status-success-border text-[11px] text-status-success flex justify-between">
            <span>Projected Inventory:</span>
            <strong className="font-semibold">{newStock} units</strong>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200">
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
