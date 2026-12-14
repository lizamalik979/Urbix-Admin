'use client';

import React from 'react';
import type { VariantDraft } from '../../../types/variant';
import SectionShell from '../SectionShell';
import { TextField, Toggle } from '../fields';
import { useVariantForm } from './useVariantForm';

export default function InventorySection({ variant }: { variant: VariantDraft }) {
  const { state, set, error, fid } = useVariantForm(variant);
  const warehouses = Array.from(new Set(state.variants.map((v) => v.warehouse.trim()).filter(Boolean)));
  const listId = fid('warehouse-options');

  return (
    <SectionShell variant={variant} section="inventory">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        <TextField
          id={fid('stock')}
          label="Stock"
          type="number"
          integer
          required={variant.status === 'active' && variant.trackInventory}
          value={variant.stock}
          onChange={(stock) => set({ stock })}
          suffix="units"
          hint={variant.trackInventory ? undefined : 'Not tracked: always shown in stock.'}
          error={error('stock')}
        />
        <TextField
          id={fid('lowStockThreshold')}
          label="Low-stock alert at"
          type="number"
          integer
          value={variant.lowStockThreshold}
          onChange={(lowStockThreshold) => set({ lowStockThreshold })}
          suffix="units"
          error={error('lowStockThreshold')}
        />
        <TextField
          id={fid('warehouse')}
          label="Warehouse / location"
          value={variant.warehouse}
          onChange={(warehouse) => set({ warehouse })}
          placeholder="Optional"
          maxLength={100}
          list={warehouses.length > 0 ? listId : undefined}
          error={error('warehouse')}
        />
        <TextField
          id={fid('minOrderQty')}
          label="Min. order quantity"
          type="number"
          integer
          value={variant.minOrderQty}
          onChange={(minOrderQty) => set({ minOrderQty })}
          error={error('minOrderQty')}
        />
        <TextField
          id={fid('maxOrderQty')}
          label="Max. order quantity"
          type="number"
          integer
          value={variant.maxOrderQty}
          onChange={(maxOrderQty) => set({ maxOrderQty })}
          placeholder="No limit"
          error={error('maxOrderQty')}
        />
      </div>
      {warehouses.length > 0 && (
        <datalist id={listId}>
          {warehouses.map((w) => (
            <option key={w} value={w} />
          ))}
        </datalist>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
        <Toggle
          id={fid('trackInventory')}
          label="Track inventory"
          description="Count stock down as orders come in."
          checked={variant.trackInventory}
          onChange={(trackInventory) => set({ trackInventory })}
        />
        <Toggle
          id={fid('allowBackorder')}
          label="Allow backorders"
          description="Keep selling when stock reaches 0."
          checked={variant.allowBackorder}
          disabled={!variant.trackInventory}
          onChange={(allowBackorder) => set({ allowBackorder })}
        />
      </div>
    </SectionShell>
  );
}
