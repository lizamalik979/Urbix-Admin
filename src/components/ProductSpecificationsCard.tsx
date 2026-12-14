'use client';

import React, { useRef, useState } from 'react';
import { ArrowLeft, Clock, Leaf, ListChecks, Plus, Scale, Trash2, Users, X } from 'lucide-react';
import {
  SERVINGS_SUGGESTIONS,
  SHELF_LIFE_SUGGESTIONS,
  SPEC_LIMITS,
  SPEC_WEIGHT_UNITS,
  filledSpecifications,
  splitIngredients,
  type SpecificationErrors,
  type SpecificationsDraft,
} from '../lib/productSpecifications';
import type { SpecWeightUnit } from '../types/product';
import { Badge } from './ui';

export interface ProductSpecificationsCardProps {
  /** Prefix for element ids, e.g. "add" or "edit". */
  id: string;
  value: SpecificationsDraft;
  onChange: (next: SpecificationsDraft) => void;
  errors?: SpecificationErrors;
  /** Shown as a hint next to the weight when the product sells variants. */
  hasVariants?: boolean;
}

/**
 * The product-level specifications editor: pack weight, servings, shelf life, ingredients (chips, in label
 * order, a pasted label is split for you) and key benefits (one bullet per row). Shared by every variant.
 */
export default function ProductSpecificationsCard({ id, value, onChange, errors = {}, hasVariants }: ProductSpecificationsCardProps) {
  const set = (patch: Partial<SpecificationsDraft>) => onChange({ ...value, ...patch });
  const filled = filledSpecifications(value);

  return (
    <section id={`${id}-specifications`} aria-labelledby={`${id}-specifications-title`} className="card p-5 sm:p-6 space-y-6 scroll-mt-24">
      <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h3 id={`${id}-specifications-title`} className="text-h4">
            Product Specifications
          </h3>
          <p className="text-sm text-ink-muted mt-0.5">
            Shared by every variant and shown on the product page. All optional, but shoppers look for these before buying.
          </p>
        </div>
        <Badge variant={filled === 5 ? 'success' : 'neutral'} size="sm" className="shrink-0">
          {filled}/5 filled
        </Badge>
      </div>

      {/* At a glance: weight, servings, shelf life */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <WeightField
          id={`${id}-spec-weight`}
          weight={value.weight}
          unit={value.weightUnit}
          onWeight={(weight) => set({ weight })}
          onUnit={(weightUnit) => set({ weightUnit })}
          error={errors.weight}
          hint={hasVariants ? 'One pack. Variants can list their own net weight.' : 'Of one pack.'}
        />
        <SuggestField
          id={`${id}-spec-servings`}
          icon={<Users className="w-3.5 h-3.5" aria-hidden />}
          label="Servings"
          value={value.servings}
          onChange={(servings) => set({ servings })}
          placeholder="e.g. 2-3 people"
          maxLength={SPEC_LIMITS.servings}
          suggestions={SERVINGS_SUGGESTIONS}
          error={errors.servings}
        />
        <SuggestField
          id={`${id}-spec-shelf-life`}
          icon={<Clock className="w-3.5 h-3.5" aria-hidden />}
          label="Shelf life"
          value={value.shelfLife}
          onChange={(shelfLife) => set({ shelfLife })}
          placeholder="e.g. 6 months from packaging"
          maxLength={SPEC_LIMITS.shelfLife}
          suggestions={SHELF_LIFE_SUGGESTIONS}
          error={errors.shelfLife}
        />
      </div>

      <IngredientsField
        id={`${id}-spec-ingredients`}
        values={value.ingredients}
        onChange={(ingredients) => set({ ingredients })}
        error={errors.ingredients}
      />

      <BenefitsField id={`${id}-spec-benefits`} values={value.benefits} onChange={(benefits) => set({ benefits })} error={errors.benefits} />
    </section>
  );
}

/* ------------------------------------------------------------------ */

function FieldLabel({ htmlFor, icon, children, aside }: { htmlFor?: string; icon: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <label htmlFor={htmlFor} className="form-label flex items-center gap-1.5">
        <span className="text-primary">{icon}</span>
        {children}
      </label>
      {aside}
    </div>
  );
}

function Message({ id, error, hint }: { id: string; error?: string; hint?: React.ReactNode }) {
  if (error)
    return (
      <p id={`${id}-error`} className="form-error mt-1">
        {error}
      </p>
    );
  if (hint)
    return (
      <p id={`${id}-hint`} className="form-hint mt-1">
        {hint}
      </p>
    );
  return null;
}

const describedBy = (id: string, error?: string, hint?: React.ReactNode) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

/* ---- Weight: number + unit in one control ---- */

function WeightField({
  id,
  weight,
  unit,
  onWeight,
  onUnit,
  error,
  hint,
}: {
  id: string;
  weight: string;
  unit: SpecWeightUnit;
  onWeight: (v: string) => void;
  onUnit: (v: SpecWeightUnit) => void;
  error?: string;
  hint?: string;
}) {
  return (
    <div className="min-w-0">
      <FieldLabel htmlFor={id} icon={<Scale className="w-3.5 h-3.5" aria-hidden />}>
        Net weight / volume
      </FieldLabel>
      <div
        className={`flex items-stretch rounded-lg border bg-canvas transition focus-within:border-primary ${
          error ? 'border-status-danger' : 'border-border'
        }`}
      >
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={weight}
          onChange={(e) => onWeight(e.target.value)}
          placeholder="250"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className="min-w-0 flex-1 bg-transparent px-3.5 py-2 text-sm font-medium text-ink outline-none border-0 focus:shadow-none"
        />
        <label htmlFor={`${id}-unit`} className="sr-only">
          Unit
        </label>
        <select
          id={`${id}-unit`}
          value={unit}
          onChange={(e) => onUnit(e.target.value as SpecWeightUnit)}
          className="shrink-0 cursor-pointer rounded-r-lg border-0 border-l border-border bg-canvas-subtle px-2.5 text-sm font-semibold text-ink outline-none focus-ring"
        >
          {SPEC_WEIGHT_UNITS.map((u) => (
            <option key={u.value} value={u.value}>
              {u.label}
            </option>
          ))}
        </select>
      </div>
      <Message id={id} error={error} hint={hint} />
    </div>
  );
}

/* ---- Text with one-click suggestions ---- */

function SuggestField({
  id,
  icon,
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  suggestions,
  error,
}: {
  id: string;
  icon: React.ReactNode;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  maxLength: number;
  suggestions: string[];
  error?: string;
}) {
  const current = value.trim().toLowerCase();
  return (
    <div className="min-w-0">
      <FieldLabel htmlFor={id} icon={icon}>
        {label}
      </FieldLabel>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error)}
        className={`form-input form-input-sm px-3.5 text-sm ${error ? 'form-input-error' : ''}`}
      />
      <Message id={id} error={error} />
      <div className="flex flex-wrap gap-1 mt-2" aria-label={`${label} suggestions`}>
        {suggestions.map((s) => {
          const on = current === s.toLowerCase();
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? '' : s)}
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition cursor-pointer focus-ring ${
                on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-canvas text-ink-secondary hover:border-primary hover:text-ink'
              }`}
            >
              {s}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---- Ingredients: ordered chips; paste a whole label ---- */

/** True while "(" or "[" is still open, so a comma belongs to the ingredient, e.g. "Emulsifiers (322, 471)". */
const insideBrackets = (text: string) => {
  let depth = 0;
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    else if ((ch === ')' || ch === ']') && depth > 0) depth--;
  }
  return depth > 0;
};

function IngredientsField({ id, values, onChange, error }: { id: string; values: string[]; onChange: (v: string[]) => void; error?: string }) {
  const [draft, setDraft] = useState('');
  const full = values.length >= SPEC_LIMITS.ingredients;

  const add = (items: string[]) => {
    const have = new Set(values.map((v) => v.toLowerCase()));
    const next = [...values];
    for (const item of items) {
      const text = item.trim().slice(0, SPEC_LIMITS.ingredientLength);
      if (!text || have.has(text.toLowerCase()) || next.length >= SPEC_LIMITS.ingredients) continue;
      have.add(text.toLowerCase());
      next.push(text);
    }
    if (next.length !== values.length) onChange(next);
  };

  const commit = () => {
    if (!draft.trim()) return;
    add(splitIngredients(draft));
    setDraft('');
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= values.length) return;
    const next = [...values];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const hint = 'In label order, largest first. Press Enter or comma to add; paste a full ingredients list and it is split for you.';

  return (
    <div className="min-w-0">
      <FieldLabel
        htmlFor={id}
        icon={<Leaf className="w-3.5 h-3.5" aria-hidden />}
        aside={
          values.length > 0 && (
            <span className="flex items-center gap-2 text-[11px] text-ink-muted">
              {values.length} ingredient{values.length === 1 ? '' : 's'}
              <button type="button" onClick={() => onChange([])} className="font-semibold text-status-danger hover:underline cursor-pointer">
                Clear all
              </button>
            </span>
          )
        }
      >
        Ingredients
      </FieldLabel>
      <div
        className={`flex flex-wrap items-center gap-1.5 p-2 bg-canvas border rounded-lg min-h-11 transition focus-within:border-primary ${
          error ? 'border-status-danger' : 'border-border'
        }`}
      >
        {values.map((value, i) => (
          <span key={`${value}-${i}`} className="badge badge-neutral text-ink max-w-full gap-1 pl-1.5">
            <span className="text-[10px] font-semibold text-ink-faint tabular-nums">{i + 1}</span>
            <span className="truncate">{value}</span>
            {i > 0 && (
              <button
                type="button"
                onClick={() => move(i, i - 1)}
                aria-label={`Move ${value} earlier`}
                title="Move earlier"
                className="text-ink-faint hover:text-ink cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" aria-hidden />
              </button>
            )}
            <button type="button" onClick={() => onChange(values.filter((_, j) => j !== i))} aria-label={`Remove ${value}`} className="text-ink-faint hover:text-status-danger cursor-pointer">
              <X className="w-3 h-3" aria-hidden />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          value={draft}
          disabled={full}
          maxLength={SPEC_LIMITS.ingredientLength}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || ((e.key === ',' || e.key === ';') && !insideBrackets(draft))) {
              e.preventDefault();
              commit();
            } else if (e.key === 'Backspace' && !draft && values.length > 0) {
              // Pull the last ingredient back into the box to fix a typo
              e.preventDefault();
              setDraft(values[values.length - 1]);
              onChange(values.slice(0, -1));
            }
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            if (!/[,;\n]/.test(text)) return;
            e.preventDefault();
            add(splitIngredients(draft + text));
            setDraft('');
          }}
          onBlur={commit}
          placeholder={full ? `Up to ${SPEC_LIMITS.ingredients}` : values.length === 0 ? 'e.g. Wheat flour, Sugar, Cocoa solids (5%)' : 'Add another…'}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className="flex-1 min-w-[180px] h-auto text-sm py-1 px-1.5 border-0 bg-transparent outline-none focus:shadow-none"
        />
      </div>
      <Message id={id} error={error} hint={hint} />
    </div>
  );
}

/* ---- Benefits: one bullet per row ---- */

function BenefitsField({ id, values, onChange, error }: { id: string; values: string[]; onChange: (v: string[]) => void; error?: string }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const rows = values.length > 0 ? values : [''];
  const full = rows.length >= SPEC_LIMITS.benefits;

  const focus = (index: number) => requestAnimationFrame(() => refs.current[index]?.focus());

  const update = (index: number, text: string) => onChange(rows.map((r, i) => (i === index ? text : r)));

  const insertAfter = (index: number, items: string[] = ['']) => {
    const room = SPEC_LIMITS.benefits - rows.length;
    if (room <= 0) return;
    const next = [...rows];
    next.splice(index + 1, 0, ...items.slice(0, room));
    onChange(next);
    focus(index + Math.min(items.length, room));
  };

  const remove = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    onChange(next.length === 1 && !next[0].trim() ? [] : next);
    focus(Math.max(0, index - 1));
  };

  const used = rows.filter((r) => r.trim()).length;

  return (
    <div className="min-w-0">
      <FieldLabel
        htmlFor={`${id}-0`}
        icon={<ListChecks className="w-3.5 h-3.5" aria-hidden />}
        aside={
          <span className="text-[11px] text-ink-muted tabular-nums">
            {used}/{SPEC_LIMITS.benefits}
          </span>
        }
      >
        Key benefits
      </FieldLabel>
      <ul className={`rounded-lg border bg-canvas divide-y divide-border ${error ? 'border-status-danger' : 'border-border'}`} aria-label="Key benefits">
        {rows.map((row, i) => (
          <li key={i} className="group flex items-center gap-2 pl-3 pr-1.5 focus-within:bg-canvas-subtle">
            <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <label htmlFor={`${id}-${i}`} className="sr-only">
              Benefit {i + 1}
            </label>
            <input
              id={`${id}-${i}`}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="text"
              value={row}
              maxLength={SPEC_LIMITS.benefitLength}
              onChange={(e) => update(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (row.trim()) insertAfter(i);
                } else if (e.key === 'Backspace' && !row && rows.length > 1) {
                  e.preventDefault();
                  remove(i);
                }
              }}
              onPaste={(e) => {
                const lines = e.clipboardData
                  .getData('text')
                  .split(/\r?\n/)
                  .map((l) => l.replace(/^\s*[-•*·]\s*/, '').trim())
                  .filter(Boolean);
                if (lines.length < 2) return;
                e.preventDefault();
                const [first, ...rest] = lines;
                const next = rows.map((r, j) => (j === i ? (r.trim() ? `${r} ${first}` : first) : r));
                const room = SPEC_LIMITS.benefits - next.length;
                next.splice(i + 1, 0, ...rest.slice(0, Math.max(0, room)));
                onChange(next);
                focus(i + Math.min(rest.length, Math.max(0, room)));
              }}
              placeholder={i === 0 ? 'e.g. High in protein' : 'Another benefit'}
              aria-describedby={error ? `${id}-error` : undefined}
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink outline-none border-0 focus:shadow-none"
            />
            {(rows.length > 1 || row) && (
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove benefit ${i + 1}`}
                className="btn btn-icon btn-ghost p-1.5 text-ink-faint opacity-60 group-hover:opacity-100 group-focus-within:opacity-100 hover:text-status-danger"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 mt-2">
        <button type="button" onClick={() => insertAfter(rows.length - 1)} disabled={full} className="btn btn-xs btn-secondary">
          <Plus className="w-3.5 h-3.5" aria-hidden />
          Add benefit
        </button>
        {error ? (
          <p id={`${id}-error`} className="form-error">
            {error}
          </p>
        ) : (
          <p className="form-hint text-right">Enter adds the next point. Paste a list to add them all.</p>
        )}
      </div>
    </div>
  );
}
