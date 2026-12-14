'use client';

import React, { useState } from 'react';
import { useVariantEditor } from './context';
import VariantCard from './VariantCard';
import { extraVariants } from '../../lib/variants/productVariant';

/** The variant cards, with drag-and-drop reordering (the row buttons and arrow keys are the fallback). */
export default function VariantList() {
  const { state, dispatch, idPrefix } = useVariantEditor();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  // Variant 1 is the product itself (edited above), so only the variants after it are listed here
  const extras = extraVariants(state.variants);
  const allSelected = extras.length > 0 && extras.every((v) => state.selectedIds.includes(v.id));
  const someSelected = state.selectedIds.length > 0 && !allSelected;

  const end = () => {
    setDragId(null);
    setOverId(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 px-3 text-xs text-ink-muted">
        <input
          id={`${idPrefix}-select-all`}
          type="checkbox"
          checked={allSelected}
          ref={(el) => {
            if (el) el.indeterminate = someSelected;
          }}
          onChange={(e) => dispatch({ type: 'selectAll', selected: e.target.checked, ids: extras.map((v) => v.id) })}
          className="w-4 h-4 cursor-pointer"
        />
        <label htmlFor={`${idPrefix}-select-all`} className="cursor-pointer">
          Select all for bulk edit
        </label>
      </div>
      <ul className="space-y-2.5" aria-label="Variants">
        {extras.map((v, i) => (
          <VariantCard
            key={v.id}
            variant={v}
            index={i + 1}
            dragging={dragId === v.id}
            dropTarget={overId === v.id && dragId !== null && dragId !== v.id}
            onDragStart={(e, card) => {
              setDragId(v.id);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', v.id);
              if (card) e.dataTransfer.setDragImage(card, 24, 24);
            }}
            onDragEnd={end}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              setOverId(v.id);
            }}
            onDrop={(e) => {
              if (!dragId) return;
              e.preventDefault();
              dispatch({ type: 'move', id: dragId, toIndex: i + 1 });
              end();
            }}
          />
        ))}
      </ul>
    </div>
  );
}
