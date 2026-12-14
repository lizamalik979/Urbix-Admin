'use client';

import type { VariantDraft } from '../../../types/variant';
import { issueFor, visibleIssues } from '../../../lib/variants/validation';
import { fieldId, useVariantEditor } from '../context';

/** What every section needs: the shared editor context plus setters, ids and errors for one variant. */
export function useVariantForm(variant: VariantDraft) {
  const ctx = useVariantEditor();
  const issues = visibleIssues(ctx.issues.byVariant[variant.id], ctx.showRequired);
  return {
    ...ctx,
    issues,
    set: (patch: Partial<VariantDraft>) => ctx.dispatch({ type: 'updateVariant', id: variant.id, patch }),
    error: (field: string) => issueFor(issues, field),
    fid: (field: string) => fieldId(ctx.idPrefix, variant.id, field),
  };
}
