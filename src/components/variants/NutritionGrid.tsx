'use client';

import React from 'react';
import type { NutritionFacts, NutritionKey } from '../../types/variant';
import { NUTRITION_FIELDS } from '../../lib/variants/model';
import { TextField } from './fields';

export interface NutritionGridProps {
  id: string;
  values: NutritionFacts;
  onChange: (values: NutritionFacts) => void;
  /** Error per nutrition key. */
  errors: Partial<Record<NutritionKey, string>>;
}

/** Nutrition facts per 100 g, every value optional. */
export default function NutritionGrid({ id, values, onChange, errors }: NutritionGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {NUTRITION_FIELDS.map(({ key, label, unit }) => (
        <TextField
          key={key}
          id={`${id}-${key}`}
          label={label}
          type="number"
          value={values[key]}
          onChange={(value) => onChange({ ...values, [key]: value })}
          suffix={unit}
          placeholder="—"
          error={errors[key]}
        />
      ))}
    </div>
  );
}
