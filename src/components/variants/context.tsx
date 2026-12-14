'use client';

import { createContext, useContext, type Dispatch, type ReactNode } from 'react';
import type { VariantPickerImage } from '../../types/product';
import type { VariantEditorState } from '../../types/variant';
import type { VariantEditorAction } from '../../lib/variants/reducer';
import type { ValidationResult } from '../../lib/variants/validation';

export interface ConfirmRequest {
  title: ReactNode;
  description: ReactNode;
  confirmLabel: string;
  variant?: 'danger' | 'warning' | 'primary';
  onConfirm: () => void;
}

/** Everything the variant editor's components share, so the sections don't need a dozen props each. */
export interface VariantEditorContextValue {
  state: VariantEditorState;
  dispatch: Dispatch<VariantEditorAction>;
  /** Prefix for element ids, unique per page. */
  idPrefix: string;
  currency: string;
  /** The product's default price (used by variants without a selling price). */
  defaultPrice: number | string;
  /** The product-level discount, which applies to variants without an MRP. */
  productDiscount: number;
  /** The product's name: what a variant without its own title is called. */
  productName: string;
  /** The product's stock: variant 1's stock. */
  productStock: number | string;
  productDescription: string;
  category: string;
  isFood: boolean;
  /** The product gallery, offered to each variant's image picker. */
  images: VariantPickerImage[];
  knownImages: Set<string>;
  /** Client checks merged with what the server last reported. */
  issues: ValidationResult;
  /** Show "required" issues (after the first publish attempt). */
  showRequired: boolean;
  /** Adds files to the product gallery and returns their refs. */
  onUploadImages: (files: FileList) => string[];
  confirm: (request: ConfirmRequest) => void;
}

const VariantEditorContext = createContext<VariantEditorContextValue | null>(null);

export const VariantEditorProvider = VariantEditorContext.Provider;

export function useVariantEditor(): VariantEditorContextValue {
  const value = useContext(VariantEditorContext);
  if (!value) throw new Error('useVariantEditor must be used inside <VariantsSection>');
  return value;
}

/** A stable element id for one of a variant's fields. */
export const fieldId = (idPrefix: string, variantId: string, field: string) =>
  `${idPrefix}-${variantId}-${field.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

/** The element id of a variant section (the section nav and the error summary scroll to it). */
export const sectionId = (idPrefix: string, variantId: string, section: string) => `${idPrefix}-${variantId}-section-${section}`;
