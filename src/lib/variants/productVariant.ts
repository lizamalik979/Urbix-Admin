import type { VariantAttribute, VariantDraft } from "../../types/variant";
import { comboKey, createVariant, generateVariants, namedAttributes, optionValue, usableAttributes } from "./model";

/**
 * The product itself is variant 1. In the editor it is `variants[0]` (once there is any variant): the admin
 * only picks its options (e.g. Weight: 100 gms); its title, price, stock and photos are the product's own
 * fields, copied in by `withProductAsFirst`. Every other variant is an extra one, added after it.
 *
 * A product without attributes is just a product: it is saved with no variants at all.
 */

/** The product's variant, if it has been started. */
export const productVariant = (variants: VariantDraft[]): VariantDraft | undefined => variants[0];

/** The variants after the product's. */
export const extraVariants = (variants: VariantDraft[]): VariantDraft[] => variants.slice(1);

/** True when the product is sold as variants (it has attribute values and its own variant). */
export const sellsVariants = (attributes: VariantAttribute[], variants: VariantDraft[]) =>
  variants.length > 0 && usableAttributes(attributes).length > 0;

/**
 * The variants with the product's fields copied into variant 1: no title of its own (so it takes the product
 * name), the product price (a blank selling price uses it), the product stock and all the product photos.
 * It is always active and the default.
 */
export function withProductAsFirst(variants: VariantDraft[], { stock, imageIds }: { stock: number | string; imageIds: string[] }): VariantDraft[] {
  if (variants.length === 0) return variants;
  const [first, ...rest] = variants;
  return [
    {
      ...first,
      title: "",
      titleEdited: false,
      sellingPrice: "",
      stock: String(stock),
      imageIds,
      status: "active",
      isDefault: true,
    },
    ...rest.map((v) => (v.isDefault ? { ...v, isDefault: false } : v)),
  ];
}

/** Variants loaded for editing, with the default one moved to the front so it becomes the product's. */
export function productFirst(variants: VariantDraft[]): VariantDraft[] {
  const at = variants.findIndex((v) => v.isDefault);
  if (at <= 0) return variants;
  return [variants[at], ...variants.slice(0, at), ...variants.slice(at + 1)];
}

/** Starts the product's variant when there is none yet. */
export const ensureProductVariant = (variants: VariantDraft[]): VariantDraft[] =>
  variants.length > 0 ? variants : [createVariant({ isDefault: true })];

/**
 * "Generate variants" with the product as variant 1: if the product hasn't got all its options yet, it takes
 * the first missing combination that agrees with what it has; every other missing combination becomes an extra
 * variant. `added` counts only the extra variants.
 */
export function generateWithProduct(
  attributes: VariantAttribute[],
  variants: VariantDraft[],
  { coverImageId }: { coverImageId?: string } = {}
): { variants: VariantDraft[]; added: number; existing: number; overLimit: number } {
  const first = variants[0];
  const firstDone = first !== undefined && comboKey(first, attributes) !== null;
  const known = firstDone || !first ? variants : variants.slice(1);
  const result = generateVariants(attributes, known, { coverImageId });
  if (result.added === 0) return { ...result, variants };
  if (!first) {
    // No product variant yet: the first combination is the product's
    return { ...result, added: result.added - 1 };
  }
  if (firstDone) return result;

  // generateVariants returned the extras (`known`) followed by the new ones
  const extras = result.variants.slice(0, known.length);
  const fresh = result.variants.slice(known.length);
  const picked = namedAttributes(attributes).filter((a) => optionValue(first, a.id));
  const match = fresh.find((f) => picked.every((a) => optionValue(f, a.id) === optionValue(first, a.id))) ?? fresh[0];
  const product = { ...first, optionValues: { ...first.optionValues, ...match.optionValues } };
  return {
    ...result,
    variants: [product, ...extras, ...fresh.filter((f) => f !== match)],
    added: result.added - 1,
  };
}
