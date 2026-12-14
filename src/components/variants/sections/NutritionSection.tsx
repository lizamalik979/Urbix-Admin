'use client';

import React from 'react';
import type { NutritionKey, VariantDraft } from '../../../types/variant';
import { NUTRITION_FIELDS } from '../../../lib/variants/model';
import SectionShell from '../SectionShell';
import NutritionGrid from '../NutritionGrid';
import { useVariantForm } from './useVariantForm';

export default function NutritionSection({ variant }: { variant: VariantDraft }) {
  const { set, error, fid } = useVariantForm(variant);
  const errors: Partial<Record<NutritionKey, string>> = {};
  for (const { key } of NUTRITION_FIELDS) errors[key] = error(`nutrition.${key}`);
  return (
    <SectionShell variant={variant} section="nutrition" description="Per 100 g. Every value is optional.">
      <NutritionGrid id={fid('nutrition')} values={variant.nutrition} onChange={(nutrition) => set({ nutrition })} errors={errors} />
    </SectionShell>
  );
}
