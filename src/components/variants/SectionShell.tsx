'use client';

import React, { type ReactNode } from 'react';
import { CopyCheck } from 'lucide-react';
import type { SectionKey, VariantDraft } from '../../types/variant';
import { SECTION_LABELS, displayTitle } from '../../lib/variants/model';
import { sectionId, useVariantEditor } from './context';

export interface SectionShellProps {
  variant: VariantDraft;
  section: SectionKey;
  description?: ReactNode;
  /** Label for the copy link; Identity only copies the status. */
  applyLabel?: string;
  children: ReactNode;
}

/**
 * One section of an expanded variant: a heading, an optional "Apply to all variants" link (copies just this
 * section's values to the other variants, after a confirm) and the fields.
 */
export default function SectionShell({ variant, section, description, applyLabel = 'Apply to all variants', children }: SectionShellProps) {
  const { state, dispatch, idPrefix, confirm } = useVariantEditor();
  const id = sectionId(idPrefix, variant.id, section);
  const others = state.variants.length - 1;
  const title = displayTitle(variant, state.attributes);

  const apply = () =>
    confirm({
      title: `Copy ${SECTION_LABELS[section]} to all variants?`,
      description: (
        <>
          The {SECTION_LABELS[section].toLowerCase()} values of <strong>{title}</strong> replace those of the other {others}{' '}
          variant{others === 1 ? '' : 's'}. Nothing else changes.
        </>
      ),
      confirmLabel: `Copy to ${others} variant${others === 1 ? '' : 's'}`,
      variant: 'warning',
      onConfirm: () => dispatch({ type: 'applySection', id: variant.id, section }),
    });

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-[140px] py-5 first:pt-4 border-t border-border first:border-t-0">
      <div className="flex items-start justify-between gap-3 mb-3.5">
        <div className="min-w-0">
          <h5 id={`${id}-title`} tabIndex={-1} className="font-heading text-sm font-semibold text-ink outline-none">
            {SECTION_LABELS[section]}
          </h5>
          {description && <p className="text-xs text-ink-muted mt-0.5">{description}</p>}
        </div>
        {others > 0 && (
          <button
            type="button"
            onClick={apply}
            className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline underline-offset-2 cursor-pointer focus-ring rounded-sm dark:text-primary-300"
          >
            <CopyCheck className="w-3.5 h-3.5" aria-hidden />
            {applyLabel}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
