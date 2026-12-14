'use client';

import React, { forwardRef } from 'react';
import { AlertCircle, ChevronRight } from 'lucide-react';
import type { SectionKey, VariantAttribute, VariantDraft } from '../../types/variant';
import { SECTION_LABELS, displayTitle } from '../../lib/variants/model';
import type { ValidationResult } from '../../lib/variants/validation';

export interface VariantIssueSummaryProps {
  issues: ValidationResult;
  attributes: VariantAttribute[];
  variants: VariantDraft[];
  /** Opens the variant and scrolls to the section. */
  onJump: (variantId: string, section: SectionKey) => void;
  /** Scrolls to the attributes (for product-level problems). */
  onJumpToAttributes?: () => void;
}

/**
 * What blocks publishing, shown at the top of the form after a publish attempt. Each variant entry jumps to
 * the variant and the first section with a problem.
 */
const VariantIssueSummary = forwardRef<HTMLDivElement, VariantIssueSummaryProps>(function VariantIssueSummary(
  { issues, attributes, variants, onJump, onJumpToAttributes },
  ref
) {
  const rows = variants
    .map((v, index) => ({ v, index, list: issues.byVariant[v.id] || [] }))
    .filter((r) => r.list.length > 0);
  const total = issues.product.length + rows.length;
  if (total === 0) return null;

  return (
    <div ref={ref} tabIndex={-1} role="alert" className="card border-status-danger-border bg-status-danger-bg/60 dark:bg-status-danger-deep/40 p-4 sm:p-5 outline-none">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-status-danger shrink-0 mt-0.5" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 className="text-h4">Fix {total === 1 ? 'this' : `these ${total}`} before publishing</h3>
          <p className="text-xs text-ink-secondary mt-0.5">Drafts may stay incomplete; active variants need every required field.</p>
          <ul className="mt-3 space-y-1.5">
            {issues.product.map((p, i) => (
              <li key={`p${i}`}>
                <button
                  type="button"
                  onClick={() => (p.variantId ? onJump(p.variantId, p.section ?? 'identity') : onJumpToAttributes?.())}
                  className="text-left text-sm text-ink hover:underline underline-offset-2 cursor-pointer focus-ring rounded-sm"
                >
                  {p.message}
                </button>
              </li>
            ))}
            {rows.map(({ v, index, list }) => {
              const sections = Array.from(new Set(list.map((i) => i.section)));
              return (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => onJump(v.id, list[0].section)}
                    className="group w-full text-left flex items-start gap-2 rounded-md px-2 py-1.5 -mx-2 hover:bg-surface/70 cursor-pointer focus-ring"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">
                        Variant {index + 1} · {displayTitle(v, attributes)}
                        <span className="ml-1.5 text-xs font-normal text-ink-muted">({v.status})</span>
                      </span>
                      <span className="block text-xs text-ink-secondary">
                        {sections.map((s) => `${SECTION_LABELS[s]}: ${list.filter((i) => i.section === s).map((i) => i.message).join('; ')}`).join(' · ')}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-ink-muted shrink-0 mt-0.5 group-hover:text-primary" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
});

export default VariantIssueSummary;
