'use client';

import React from 'react';
import type { VariantDraft } from '../../../types/variant';
import { specTemplate } from '../../../lib/variants/categoryConfig';
import SectionShell from '../SectionShell';
import SpecTable from '../SpecTable';
import { useVariantForm } from './useVariantForm';

export default function SpecsSection({ variant }: { variant: VariantDraft }) {
  const { set, error, fid, category } = useVariantForm(variant);
  return (
    <SectionShell variant={variant} section="specs" description="Shown as a table on the product page, in this order.">
      <SpecTable
        id={fid('specs')}
        rows={variant.specs}
        onChange={(specs) => set({ specs })}
        templateKeys={specTemplate(category)}
        categoryName={category}
        error={error('specs')}
      />
    </SectionShell>
  );
}
