/**
 * Product-level specifications (weight, servings, shelf life, ingredients, benefits): the form's draft
 * shape, converting to and from the API, and the same limits the backend enforces (cleanSpecifications in
 * the product controller), so a bad value is caught before saving.
 */
import type { Product, ProductSpecifications, SpecWeightUnit } from "../types/product";

export const SPEC_WEIGHT_UNITS: { value: SpecWeightUnit; label: string }[] = [
  { value: "g", label: "g" },
  { value: "kg", label: "kg" },
  { value: "ml", label: "ml" },
  { value: "l", label: "L" },
  { value: "pcs", label: "pcs" },
];

export const SPEC_LIMITS = {
  weightMax: 1_000_000,
  servings: 100,
  shelfLife: 200,
  ingredients: 100,
  ingredientLength: 200,
  benefits: 20,
  benefitLength: 300,
} as const;

export const SHELF_LIFE_SUGGESTIONS = ["3 months", "6 months", "9 months", "12 months", "18 months"];
export const SERVINGS_SUGGESTIONS = ["1 person", "2-3 people", "4-5 people", "Family pack"];

/** The form's copy: the weight stays text while it is typed. */
export interface SpecificationsDraft {
  weight: string;
  weightUnit: SpecWeightUnit;
  servings: string;
  shelfLife: string;
  ingredients: string[];
  benefits: string[];
}

export type SpecificationField = keyof SpecificationsDraft;
export type SpecificationErrors = Partial<Record<SpecificationField, string>>;

const UNITS = new Set<string>(SPEC_WEIGHT_UNITS.map((u) => u.value));

export const emptySpecifications = (): SpecificationsDraft => ({
  weight: "",
  weightUnit: "g",
  servings: "",
  shelfLife: "",
  ingredients: [],
  benefits: [],
});

const textList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((v) => String(v ?? "").trim()).filter(Boolean) : [];

export function specificationsFromProduct(product: Pick<Product, "specifications"> | null | undefined): SpecificationsDraft {
  const s = product?.specifications;
  if (!s) return emptySpecifications();
  const unit = String(s.weightUnit || "g").toLowerCase();
  return {
    weight: typeof s.weight === "number" && Number.isFinite(s.weight) ? String(s.weight) : "",
    weightUnit: (UNITS.has(unit) ? unit : "g") as SpecWeightUnit,
    servings: s.servings || "",
    shelfLife: s.shelfLife || "",
    ingredients: textList(s.ingredients),
    benefits: textList(s.benefits),
  };
}

/** Case-insensitive de-duplication that keeps the first spelling and the order (as the backend does). */
const dedupe = (items: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const item = raw.trim();
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
};

/** The body sent as `specifications` to `/product/add` and `/product/update`. Call after validation. */
export function specificationsPayload(draft: SpecificationsDraft): ProductSpecifications {
  const weight = draft.weight.trim() === "" ? null : Number(draft.weight);
  return {
    weight: weight !== null && Number.isFinite(weight) ? weight : null,
    weightUnit: draft.weightUnit,
    servings: draft.servings.trim(),
    shelfLife: draft.shelfLife.trim(),
    ingredients: dedupe(draft.ingredients),
    benefits: dedupe(draft.benefits),
  };
}

export function validateSpecifications(draft: SpecificationsDraft): SpecificationErrors {
  const errors: SpecificationErrors = {};
  const weight = draft.weight.trim();
  if (weight !== "") {
    const n = Number(weight);
    if (!Number.isFinite(n)) errors.weight = "Enter a number, e.g. 250";
    else if (n <= 0) errors.weight = "Must be more than 0";
    else if (n > SPEC_LIMITS.weightMax) errors.weight = `At most ${SPEC_LIMITS.weightMax.toLocaleString("en-IN")}`;
  }
  if (draft.servings.trim().length > SPEC_LIMITS.servings) errors.servings = `At most ${SPEC_LIMITS.servings} characters`;
  if (draft.shelfLife.trim().length > SPEC_LIMITS.shelfLife) errors.shelfLife = `At most ${SPEC_LIMITS.shelfLife} characters`;

  const ingredients = dedupe(draft.ingredients);
  if (ingredients.length > SPEC_LIMITS.ingredients) errors.ingredients = `At most ${SPEC_LIMITS.ingredients} ingredients`;
  else if (ingredients.some((i) => i.length > SPEC_LIMITS.ingredientLength))
    errors.ingredients = `Each ingredient can be at most ${SPEC_LIMITS.ingredientLength} characters`;

  const benefits = dedupe(draft.benefits);
  if (benefits.length > SPEC_LIMITS.benefits) errors.benefits = `At most ${SPEC_LIMITS.benefits} benefits`;
  else if (benefits.some((b) => b.length > SPEC_LIMITS.benefitLength))
    errors.benefits = `Each benefit can be at most ${SPEC_LIMITS.benefitLength} characters`;
  return errors;
}

export const hasSpecificationErrors = (errors: SpecificationErrors) => Object.keys(errors).length > 0;

/** How many of the five shopper-facing specs are filled in (weight, servings, shelf life, ingredients, benefits). */
export function filledSpecifications(draft: SpecificationsDraft): number {
  return [
    draft.weight.trim() !== "",
    draft.servings.trim() !== "",
    draft.shelfLife.trim() !== "",
    draft.ingredients.length > 0,
    draft.benefits.some((b) => b.trim() !== ""),
  ].filter(Boolean).length;
}

/** "250 g", "1.5 L", or "" without a weight. */
export function formatSpecWeight(weight: number | string | null | undefined, unit: SpecWeightUnit): string {
  if (weight === null || weight === undefined || String(weight).trim() === "") return "";
  const label = SPEC_WEIGHT_UNITS.find((u) => u.value === unit)?.label || unit;
  return `${weight} ${label}`;
}

/**
 * Splits a pasted ingredient list on commas and semicolons, but not inside brackets, so label text like
 * "Wheat flour, Emulsifiers (INS 322, 471), Salt" gives three ingredients.
 */
export function splitIngredients(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text.replace(/\r?\n/g, ",")) {
    if (ch === "(" || ch === "[") depth++;
    else if ((ch === ")" || ch === "]") && depth > 0) depth--;
    if ((ch === "," || ch === ";") && depth === 0) {
      out.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out
    .map((s) => s.replace(/^\s*(ingredients?\s*:)/i, "").replace(/\.\s*$/, "").trim())
    .filter(Boolean);
}
