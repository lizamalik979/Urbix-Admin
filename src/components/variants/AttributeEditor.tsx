'use client';

import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { Plus, X } from 'lucide-react';
import type { VariantAttribute } from '../../types/variant';
import { variantsUsingValue } from '../../lib/variants/model';
import { DEFAULT_PRESETS, categoryConfig } from '../../lib/variants/categoryConfig';
import { useVariantEditor } from './context';

/**
 * The attributes (option groups) and their values, as KEY + value chips. Removing a value or an attribute
 * that variants use asks first; the variants are kept, with that value cleared.
 */
export default function AttributeEditor() {
  const { state, dispatch, idPrefix, category, confirm } = useVariantEditor();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const config = categoryConfig(category);
  const presets = config?.presets ?? DEFAULT_PRESETS;

  const addValue = (a: VariantAttribute) => {
    const value = (drafts[a.id] || '').trim();
    if (!value) return;
    dispatch({ type: 'addAttributeValue', attributeId: a.id, value });
    setDrafts((d) => ({ ...d, [a.id]: '' }));
  };

  const removeValue = (a: VariantAttribute, value: string) => {
    const users = variantsUsingValue(state.variants, a.id, value);
    if (users.length === 0) {
      dispatch({ type: 'removeAttributeValue', attributeId: a.id, value });
      return;
    }
    confirm({
      title: `Remove ${a.name.trim() || 'this'} "${value}"?`,
      description: (
        <>
          {users.length} variant{users.length === 1 ? ' uses' : 's use'} it. They are kept, but their {a.name.trim() || 'value'} is cleared, so
          you&apos;ll need to choose another one (or delete them) before publishing.
        </>
      ),
      confirmLabel: 'Remove value',
      variant: 'warning',
      onConfirm: () => dispatch({ type: 'removeAttributeValue', attributeId: a.id, value }),
    });
  };

  const removeAttribute = (a: VariantAttribute) => {
    const users = state.variants.filter((v) => (v.optionValues[a.id] ?? '').trim());
    if (users.length === 0) {
      dispatch({ type: 'removeAttribute', attributeId: a.id });
      return;
    }
    confirm({
      title: `Remove the ${a.name.trim() || 'unnamed'} attribute?`,
      description: `${users.length} variant${users.length === 1 ? ' has' : 's have'} a value for it. The variants are kept without it, which may leave some with the same options.`,
      confirmLabel: 'Remove attribute',
      variant: 'warning',
      onConfirm: () => dispatch({ type: 'removeAttribute', attributeId: a.id }),
    });
  };

  const addPreset = (name: string) => {
    if (state.attributes.some((a) => a.name.trim().toLowerCase() === name.toLowerCase())) {
      toast.info(`Attribute '${name}' is already added.`);
      return;
    }
    // Reuse an empty, unnamed row if there is one
    const blank = state.attributes.find((a) => !a.name.trim() && a.values.length === 0);
    if (blank) dispatch({ type: 'renameAttribute', attributeId: blank.id, name });
    else dispatch({ type: 'addAttribute', name });
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="nav-label text-ink-muted mr-1">Presets:</span>
        {presets.map((p) => (
          <button key={p.name} type="button" onClick={() => addPreset(p.name)} className="btn btn-xs btn-secondary hover:border-primary hover:text-primary">
            {p.label}
          </button>
        ))}
      </div>

      {state.attributes.length === 0 ? (
        <div className="py-6 px-4 text-center border-2 border-dashed border-border rounded-lg bg-canvas">
          <p className="text-sm text-ink-muted font-medium">No attributes yet. Use a preset or add one below.</p>
        </div>
      ) : (
        state.attributes.map((a, i) => {
          const keyId = `${idPrefix}-attr-${a.id}-name`;
          const valueId = `${idPrefix}-attr-${a.id}-value`;
          const name = a.name.trim() || `attribute ${i + 1}`;
          return (
            <div key={a.id} className="p-4 bg-canvas border border-border rounded-lg space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1 max-w-xs">
                  <label htmlFor={keyId} className="nav-label text-ink-muted">
                    Key
                  </label>
                  <input
                    id={keyId}
                    type="text"
                    value={a.name}
                    maxLength={50}
                    onChange={(e) => dispatch({ type: 'renameAttribute', attributeId: a.id, name: e.target.value })}
                    placeholder="e.g. Weight, Flavour"
                    className="form-input form-input-sm bg-surface font-semibold"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeAttribute(a)}
                  className="btn btn-xs btn-ghost text-status-danger hover:text-status-danger hover:bg-status-danger-bg dark:text-status-danger-soft dark:hover:bg-status-danger-deep"
                >
                  Remove
                </button>
              </div>

              <div>
                <label htmlFor={valueId} className="block text-xs font-medium text-ink-muted mb-1.5">
                  {a.name.trim() || 'Attribute'} values (press{' '}
                  <kbd className="bg-surface border border-border px-1.5 rounded-sm text-[10px] font-body text-ink-secondary">Enter</kbd> or{' '}
                  <kbd className="bg-surface border border-border px-1.5 rounded-sm text-[10px] font-body text-ink-secondary">,</kbd> to add)
                </label>
                <div className="flex flex-wrap items-center gap-1.5 p-2 bg-surface border border-border rounded-lg min-h-11 focus-within:border-primary transition">
                  {a.values.map((value) => {
                    const used = variantsUsingValue(state.variants, a.id, value).length;
                    return (
                      <span key={value} className="badge badge-neutral text-ink" title={used ? `Used by ${used} variant${used === 1 ? '' : 's'}` : undefined}>
                        {value}
                        {used > 0 && <span className="text-[10px] text-ink-muted">·{used}</span>}
                        <button
                          type="button"
                          onClick={() => removeValue(a, value)}
                          aria-label={`Remove ${name} value ${value}`}
                          className="text-ink-faint hover:text-status-danger cursor-pointer"
                        >
                          <X className="w-3 h-3" aria-hidden />
                        </button>
                      </span>
                    );
                  })}
                  <input
                    id={valueId}
                    type="text"
                    value={drafts[a.id] || ''}
                    maxLength={60}
                    onChange={(e) => setDrafts((d) => ({ ...d, [a.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addValue(a);
                      }
                    }}
                    // Keep a typed value that wasn't confirmed with Enter
                    onBlur={() => addValue(a)}
                    placeholder={a.values.length === 0 ? config?.placeholder || 'Type an option and press Enter' : 'Add more…'}
                    className="flex-1 min-w-[140px] h-auto text-sm py-1 px-1.5 outline-none border-0 bg-transparent focus:shadow-none"
                  />
                </div>
              </div>
            </div>
          );
        })
      )}

      <button type="button" onClick={() => dispatch({ type: 'addAttribute' })} className="btn btn-sm btn-outline">
        <Plus className="w-4 h-4" aria-hidden />
        Add another attribute
      </button>
    </div>
  );
}
