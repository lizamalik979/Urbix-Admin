import type { Product, ProductAttribute, ProductVariant, VariantPayload } from "../../types/product";
import type {
  NutritionFacts,
  NutritionKey,
  SectionKey,
  SpecRow,
  VariantAttribute,
  VariantDraft,
  VariantStatus,
  WeightUnit,
} from "../../types/variant";

/**
 * The variant model: pure helpers the reducer, the components and the pages share. Nothing here touches
 * React or the network, so every helper is unit tested (model.test.ts).
 */

/** Must match the backend's VARIANT_SEPARATOR: labels are cart keys and order line sizes. */
export const VARIANT_SEPARATOR = " / ";
/** The backend rejects more variants than this per product. */
export const MAX_VARIANTS = 100;

export const SECTION_KEYS: SectionKey[] = [
  "identity",
  "media",
  "pricing",
  "inventory",
  "shipping",
  "details",
  "specs",
  "nutrition",
];

export const SECTION_LABELS: Record<SectionKey, string> = {
  identity: "Identity",
  media: "Media",
  pricing: "Pricing & tax",
  inventory: "Inventory",
  shipping: "Shipping",
  details: "Details",
  specs: "Specifications",
  nutrition: "Nutrition",
};

/** Short names for the sticky section nav. */
export const SECTION_NAV_LABELS: Record<SectionKey, string> = {
  ...SECTION_LABELS,
  pricing: "Pricing",
  specs: "Specs",
};

export const VARIANT_STATUSES: { value: VariantStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "draft", label: "Draft" },
  { value: "hidden", label: "Hidden" },
];

export const GST_RATES = ["0", "5", "12", "18", "28"] as const;

export const WEIGHT_UNITS: WeightUnit[] = ["g", "kg", "ml", "l", "pcs"];

export const NUTRITION_FIELDS: { key: NutritionKey; label: string; unit: string }[] = [
  { key: "energyKcal", label: "Energy", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbohydrates", label: "Carbohydrates", unit: "g" },
  { key: "sugar", label: "Sugar", unit: "g" },
  { key: "fat", label: "Total fat", unit: "g" },
  { key: "saturatedFat", label: "Saturated fat", unit: "g" },
  { key: "sodium", label: "Sodium", unit: "mg" },
];

/**
 * The fields "Apply to all variants" copies for each section. Identity copies only the status: option values,
 * title, SKU, barcode and the default flag belong to one variant.
 */
export const SECTION_FIELDS: Record<SectionKey, (keyof VariantDraft)[]> = {
  identity: ["status"],
  media: ["imageIds"],
  pricing: ["mrp", "sellingPrice", "costPrice", "gstRate", "hsnCode", "priceIncludesTax"],
  inventory: ["stock", "lowStockThreshold", "trackInventory", "allowBackorder", "minOrderQty", "maxOrderQty", "warehouse"],
  shipping: ["netWeight", "netWeightUnit", "shippingWeight", "length", "width", "height", "packSize"],
  details: ["shortDescription", "highlights"],
  specs: ["specs"],
  nutrition: ["nutrition"],
};

// ---------------------------------------------------------------------------
// Construction
// ---------------------------------------------------------------------------

let nextId = 0;
/** A client-side key; never saved. */
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(nextId++).toString(36)}`;

export const emptyNutrition = (): NutritionFacts => ({
  energyKcal: "",
  protein: "",
  carbohydrates: "",
  sugar: "",
  fat: "",
  saturatedFat: "",
  sodium: "",
});

export const createAttribute = (name = "", values: string[] = []): VariantAttribute => ({ id: newId("a"), name, values });

export const createSpecRow = (key = "", value = ""): SpecRow => ({ id: newId("s"), key, value });

/** A new, empty, active variant. */
export function createVariant(overrides: Partial<VariantDraft> = {}): VariantDraft {
  return {
    id: newId("v"),
    optionValues: {},
    title: "",
    titleEdited: false,
    sku: "",
    barcode: "",
    status: "active",
    isDefault: false,
    imageIds: [],
    mrp: "",
    sellingPrice: "",
    costPrice: "",
    gstRate: "",
    hsnCode: "",
    priceIncludesTax: true,
    stock: "0",
    lowStockThreshold: "5",
    trackInventory: true,
    allowBackorder: false,
    minOrderQty: "1",
    maxOrderQty: "",
    warehouse: "",
    netWeight: "",
    netWeightUnit: "g",
    shippingWeight: "",
    length: "",
    width: "",
    height: "",
    packSize: "",
    shortDescription: "",
    highlights: [],
    specs: [],
    nutrition: emptyNutrition(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Options, titles, combinations
// ---------------------------------------------------------------------------

/** Attributes with a name and at least one value, trimmed. */
export function usableAttributes(attributes: VariantAttribute[]): VariantAttribute[] {
  return attributes
    .map((a) => ({ ...a, name: a.name.trim(), values: a.values.map((v) => v.trim()).filter(Boolean) }))
    .filter((a) => a.name && a.values.length > 0);
}

/** Attributes that have a name (unnamed ones are dropped on save). */
export const namedAttributes = (attributes: VariantAttribute[]) => attributes.filter((a) => a.name.trim());

export const optionValue = (v: VariantDraft, attributeId: string) => (v.optionValues[attributeId] ?? "").trim();

/** "150 g / Peri Peri": the chosen values of the named attributes, in attribute order. */
export function autoTitle(v: VariantDraft, attributes: VariantAttribute[]): string {
  return namedAttributes(attributes)
    .map((a) => optionValue(v, a.id))
    .filter(Boolean)
    .join(VARIANT_SEPARATOR);
}

/** The name shown for a variant: its title, else its option values, else "Untitled variant". */
export const displayTitle = (v: VariantDraft, attributes: VariantAttribute[]) =>
  v.title.trim() || autoTitle(v, attributes) || "Untitled variant";

/**
 * A variant's title is only what the admin typed; blank means "use the product name" (see variantsPayload).
 * Kept as a hook for the places that used to fill in an automatic title: it clears a title nobody typed.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- same signature as before, for its callers
export const withAutoTitle = (v: VariantDraft, _attributes?: VariantAttribute[]): VariantDraft =>
  v.titleEdited ? v : v.title === "" ? v : { ...v, title: "" };

/** A key for the variant's full combination, or null while any named attribute has no value. */
export function comboKey(v: VariantDraft, attributes: VariantAttribute[]): string | null {
  const named = namedAttributes(attributes);
  if (named.length === 0) return null;
  const values = named.map((a) => optionValue(v, a.id));
  return values.some((x) => !x) ? null : values.join("\u0000");
}

/** "150 g" → { value: "150", unit: "g" }; "1.5 kg", "500ml", "1L" work too. Null when it isn't a weight/volume. */
export function parseWeight(text: string): { value: string; unit: WeightUnit } | null {
  const m = text.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|gm|gms|grams?|kg|ml|l|ltr|litres?|liters?)$/i);
  if (!m) return null;
  const raw = m[2].toLowerCase();
  const unit: WeightUnit = raw.startsWith("k") ? "kg" : raw === "ml" ? "ml" : raw.startsWith("l") ? "l" : "g";
  return { value: m[1].replace(",", "."), unit };
}

/** Prefills net weight from a Weight / Volume option value, when the variant has none yet. */
function withWeightFromOptions(v: VariantDraft, attributes: VariantAttribute[]): VariantDraft {
  if (v.netWeight.trim()) return v;
  for (const a of attributes) {
    if (!/^(weight|volume|net weight|size)$/i.test(a.name.trim())) continue;
    const parsed = parseWeight(optionValue(v, a.id));
    if (parsed) return { ...v, netWeight: parsed.value, netWeightUnit: parsed.unit };
  }
  return v;
}

/** Every combination of the usable attributes' values, as optionValues records. */
export function combinations(attributes: VariantAttribute[]): Record<string, string>[] {
  const usable = usableAttributes(attributes);
  if (usable.length === 0 || usable.length !== namedAttributes(attributes).length) return [];
  let combos: Record<string, string>[] = [{}];
  for (const a of usable) {
    combos = combos.flatMap((c) => a.values.map((value) => ({ ...c, [a.id]: value })));
  }
  return combos;
}

export interface GenerateResult {
  variants: VariantDraft[];
  /** Variants added. */
  added: number;
  /** Combinations that already had a variant. */
  existing: number;
  /** Combinations left out because of the variant limit. */
  overLimit: number;
}

/**
 * Adds one variant per combination of attribute values that no variant covers yet. Existing variants are kept
 * as they are (never deleted or changed). New variants get the product cover as their image when there is one,
 * and their net weight from a Weight option. The first variant becomes the default when none is.
 */
export function generateVariants(
  attributes: VariantAttribute[],
  variants: VariantDraft[],
  { coverImageId }: { coverImageId?: string } = {}
): GenerateResult {
  const have = new Set(variants.map((v) => comboKey(v, attributes)).filter((k): k is string => k !== null));
  const missing = combinations(attributes).filter((values) => {
    const key = comboKey(createVariant({ optionValues: values }), attributes);
    return key !== null && !have.has(key);
  });
  const room = Math.max(0, MAX_VARIANTS - variants.length);
  const fresh = missing.slice(0, room).map((optionValues) =>
    withWeightFromOptions(
      withAutoTitle(createVariant({ optionValues, imageIds: coverImageId ? [coverImageId] : [] }), attributes),
      attributes
    )
  );
  return {
    variants: ensureSingleDefault([...variants, ...fresh]),
    added: fresh.length,
    existing: combinations(attributes).length - missing.length,
    overLimit: missing.length - fresh.length,
  };
}

/** Why "Generate variants" (or "Add variant") can't run yet, with the attribute field to fix. */
export interface GenerateBlocker {
  kind: "noAttributes" | "unnamed" | "noValues" | "limit" | "allExist";
  message: string;
  attributeId?: string;
  field?: "name" | "value";
}

/** The first thing stopping generation, or null when it would add variants. */
export function generateBlocker(attributes: VariantAttribute[], variants: VariantDraft[]): GenerateBlocker | null {
  if (attributes.length === 0) return { kind: "noAttributes", message: "Add an attribute first, e.g. Weight or Flavour." };
  const named = namedAttributes(attributes);
  if (named.length === 0) {
    return { kind: "unnamed", message: "Type a key for the attribute, e.g. Weight or Flavour.", attributeId: attributes[0].id, field: "name" };
  }
  const empty = named.filter((a) => !a.values.some((v) => v.trim()));
  if (empty.length > 0) {
    const names = empty.map((a) => a.name.trim()).join(", ");
    return { kind: "noValues", message: `Add a value to ${names}: type it and press Enter.`, attributeId: empty[0].id, field: "value" };
  }
  if (variants.length >= MAX_VARIANTS) return { kind: "limit", message: `A product can have up to ${MAX_VARIANTS} variants.` };
  if (generateVariants(attributes, variants).added === 0) return { kind: "allExist", message: "Every combination already has a variant." };
  return null;
}

/** "Add variant" only needs a named attribute and room; the new variant's values are picked in its card. */
export const addVariantBlocker = (attributes: VariantAttribute[], variants: VariantDraft[]): GenerateBlocker | null => {
  const b = generateBlocker(attributes, variants);
  return b && (b.kind === "noAttributes" || b.kind === "unnamed" || b.kind === "limit") ? b : null;
};

// ---------------------------------------------------------------------------
// Editing operations (all pure: they return new arrays)
// ---------------------------------------------------------------------------

/** A copy of everything except SKU, barcode and the default flag. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept for callers
export function duplicateVariant(v: VariantDraft, _attributes: VariantAttribute[] = []): VariantDraft {
  return {
    ...v,
    id: newId("v"),
    optionValues: { ...v.optionValues },
    sku: "",
    barcode: "",
    isDefault: false,
    imageIds: [...v.imageIds],
    highlights: [...v.highlights],
    specs: v.specs.map((row) => createSpecRow(row.key, row.value)),
    nutrition: { ...v.nutrition },
  };
}

/** Inserts a duplicate of `id` right after it. */
export function insertDuplicate(variants: VariantDraft[], id: string, attributes: VariantAttribute[] = []): VariantDraft[] {
  const at = variants.findIndex((v) => v.id === id);
  if (at === -1 || variants.length >= MAX_VARIANTS) return variants;
  const next = [...variants];
  next.splice(at + 1, 0, duplicateVariant(variants[at], attributes));
  return next;
}

/** Copies one section's fields from `sourceId` to every other variant. */
export function applySectionToAll(variants: VariantDraft[], sourceId: string, section: SectionKey): VariantDraft[] {
  const source = variants.find((v) => v.id === sourceId);
  if (!source) return variants;
  return variants.map((v) => {
    if (v.id === sourceId) return v;
    const copy: Partial<VariantDraft> = {};
    for (const field of SECTION_FIELDS[section]) {
      const value = source[field];
      (copy as Record<string, unknown>)[field] =
        field === "specs"
          ? source.specs.map((row) => createSpecRow(row.key, row.value))
          : Array.isArray(value)
            ? [...value]
            : value && typeof value === "object"
              ? { ...value }
              : value;
    }
    return { ...v, ...copy };
  });
}

export interface BulkPatch {
  sellingPrice?: string;
  stock?: string;
  status?: VariantStatus;
  gstRate?: string;
}

/** Applies the bulk-edit bar's values to the selected variants. */
export function bulkEdit(variants: VariantDraft[], ids: string[], patch: BulkPatch): VariantDraft[] {
  const pick = new Set(ids);
  const clean: Partial<VariantDraft> = {};
  if (patch.sellingPrice !== undefined) clean.sellingPrice = patch.sellingPrice.trim();
  if (patch.stock !== undefined) clean.stock = String(Math.max(0, Math.floor(Number(patch.stock) || 0)));
  if (patch.status !== undefined) clean.status = patch.status;
  if (patch.gstRate !== undefined) clean.gstRate = patch.gstRate;
  return variants.map((v) => (pick.has(v.id) ? { ...v, ...clean } : v));
}

/** Makes `id` the one default variant. */
export const setDefault = (variants: VariantDraft[], id: string): VariantDraft[] =>
  variants.some((v) => v.id === id) ? variants.map((v) => ({ ...v, isDefault: v.id === id })) : variants;

/** Exactly one default whenever there are variants: keeps the first marked one, else the first active, else the first. */
export function ensureSingleDefault(variants: VariantDraft[]): VariantDraft[] {
  if (variants.length === 0) return variants;
  const marked = variants.filter((v) => v.isDefault);
  if (marked.length === 1) return variants;
  const pick = marked[0] || variants.find((v) => v.status === "active") || variants[0];
  return variants.map((v) => (v.isDefault === (v.id === pick.id) ? v : { ...v, isDefault: v.id === pick.id }));
}

/** Moves `id` to `toIndex` (clamped). */
export function moveVariant(variants: VariantDraft[], id: string, toIndex: number): VariantDraft[] {
  const from = variants.findIndex((v) => v.id === id);
  const to = Math.max(0, Math.min(variants.length - 1, toIndex));
  if (from === -1 || from === to) return variants;
  const next = [...variants];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Removes a variant; if it was the default another one takes over. */
export const removeVariant = (variants: VariantDraft[], id: string): VariantDraft[] =>
  ensureSingleDefault(variants.filter((v) => v.id !== id));

/** The variants that use `value` for attribute `attributeId`. */
export const variantsUsingValue = (variants: VariantDraft[], attributeId: string, value: string) =>
  variants.filter((v) => optionValue(v, attributeId) === value.trim());

/** Clears `value` of attribute `attributeId` from every variant (call alongside removing the value). */
export function clearOptionValue(
  variants: VariantDraft[],
  attributes: VariantAttribute[],
  attributeId: string,
  value: string
): VariantDraft[] {
  return variants.map((v) => {
    if (optionValue(v, attributeId) !== value.trim()) return v;
    const optionValues = { ...v.optionValues };
    delete optionValues[attributeId];
    return withAutoTitle({ ...v, optionValues }, attributes);
  });
}

/** Drops image refs that are no longer in the gallery. */
export function pruneImages(variants: VariantDraft[], knownRefs: string[]): VariantDraft[] {
  const known = new Set(knownRefs);
  let changed = false;
  const next = variants.map((v) => {
    const kept = v.imageIds.filter((ref) => known.has(ref));
    if (kept.length === v.imageIds.length) return v;
    changed = true;
    return { ...v, imageIds: kept };
  });
  return changed ? next : variants;
}

// ---------------------------------------------------------------------------
// Numbers, pricing, stock
// ---------------------------------------------------------------------------

/** '' → null; otherwise the number (NaN for text that isn't one). */
export function numberOrNull(text: string): number | null {
  const t = text.trim();
  return t === "" ? null : Number(t);
}

const finite = (n: number | null): n is number => n !== null && Number.isFinite(n);
const roundMoney = (n: number) => Math.round(n * 100) / 100;

/** The selling price: the variant's own, else the product default; null when neither is set. */
export function effectiveSellingPrice(v: VariantDraft, defaultPrice: number | string): number | null {
  const own = numberOrNull(v.sellingPrice);
  if (own !== null) return finite(own) ? own : null;
  const fallback = Number(defaultPrice);
  return Number.isFinite(fallback) && fallback > 0 ? fallback : null;
}

/** MRP discount in whole percent; 0 without an MRP or when the selling price isn't below it. Same rule as the backend. */
export function discountFromMrp(mrp: number | null, selling: number | null): number {
  return finite(mrp) && finite(selling) && mrp > 0 && selling < mrp ? Math.round(((mrp - selling) / mrp) * 100) : 0;
}

export interface PriceSummary {
  /** What the shopper pays. */
  pays: number;
  /** Struck-through price (MRP, or the selling price when the product discount applies); null when there's no discount. */
  was: number | null;
  discountPercent: number;
  /** Where the discount comes from. */
  source: "mrp" | "product" | "none";
}

/**
 * What a variant sells at. With an MRP the shopper pays the selling price and the discount is the gap to the
 * MRP; without one the product-level discount applies to the selling price (the original rule). Null without
 * a price. Matches getUnitPrice in the backend's utils/variantPricing.ts.
 */
export function priceSummary(v: VariantDraft, defaultPrice: number | string, productDiscount: number): PriceSummary | null {
  const selling = effectiveSellingPrice(v, defaultPrice);
  if (selling === null || selling <= 0) return null;
  const mrp = numberOrNull(v.mrp);
  if (finite(mrp) && mrp > 0 && mrp >= selling) {
    const pct = discountFromMrp(mrp, selling);
    return { pays: selling, was: pct > 0 ? mrp : null, discountPercent: pct, source: pct > 0 ? "mrp" : "none" };
  }
  const d = Math.min(100, Math.max(0, Number(productDiscount) || 0));
  if (d > 0) return { pays: roundMoney(selling * (1 - d / 100)), was: selling, discountPercent: d, source: "product" };
  return { pays: selling, was: null, discountPercent: 0, source: "none" };
}

/** Selling price minus cost price, when both are known. */
export function margin(v: VariantDraft, defaultPrice: number | string): { amount: number; percent: number } | null {
  const selling = effectiveSellingPrice(v, defaultPrice);
  const cost = numberOrNull(v.costPrice);
  if (selling === null || !finite(cost) || selling <= 0) return null;
  const amount = roundMoney(selling - cost);
  return { amount, percent: Math.round((amount / selling) * 1000) / 10 };
}

export const variantStock = (v: VariantDraft) => Math.max(0, Math.floor(Number(v.stock) || 0));

/** Product-level stock: the sum of every variant's stock. */
export const totalStock = (variants: VariantDraft[]) => variants.reduce((sum, v) => sum + variantStock(v), 0);

export const lowStockThreshold = (v: VariantDraft) => {
  const n = numberOrNull(v.lowStockThreshold);
  return finite(n) && n >= 0 ? n : 5;
};

/** In stock / low / out, as the storefront badge shows it. Untracked inventory is always in stock. */
export function stockState(v: VariantDraft): "in" | "low" | "out" {
  if (!v.trackInventory) return "in";
  const stock = variantStock(v);
  if (stock <= 0) return v.allowBackorder ? "low" : "out";
  return stock <= lowStockThreshold(v) ? "low" : "in";
}

/** The product's "From ₹X": the lowest selling price among active variants (null when none has one). */
export function lowestActivePrice(variants: VariantDraft[], defaultPrice: number | string): number | null {
  const prices = variants
    .filter((v) => v.status === "active")
    .map((v) => effectiveSellingPrice(v, defaultPrice))
    .filter((p): p is number => p !== null && p > 0);
  return prices.length > 0 ? Math.min(...prices) : null;
}

/** The variant the storefront preselects: the default one, else the first. */
export const defaultVariant = (variants: VariantDraft[]) => variants.find((v) => v.isDefault) || variants[0];

// ---------------------------------------------------------------------------
// Completeness ("6/8 sections done")
// ---------------------------------------------------------------------------

const filled = (s: string) => s.trim() !== "";

/** Which sections of a variant are filled in (not whether they're valid; see validation.ts). */
export function completedSections(
  v: VariantDraft,
  attributes: VariantAttribute[],
  { isFood, defaultPrice, knownImages }: { isFood: boolean; defaultPrice: number | string; knownImages?: Set<string> }
): { done: SectionKey[]; sections: SectionKey[] } {
  const sections = SECTION_KEYS.filter((s) => s !== "nutrition" || isFood);
  const images = knownImages ? v.imageIds.filter((r) => knownImages.has(r)) : v.imageIds;
  const checks: Record<SectionKey, boolean> = {
    identity: comboKey(v, attributes) !== null && filled(v.sku),
    media: images.length > 0,
    pricing: effectiveSellingPrice(v, defaultPrice) !== null && filled(v.mrp) && filled(v.gstRate),
    inventory: !v.trackInventory || filled(v.stock),
    shipping: filled(v.netWeight) && filled(v.shippingWeight) && filled(v.length) && filled(v.width) && filled(v.height),
    details: filled(v.shortDescription) || v.highlights.length > 0,
    specs: v.specs.some((row) => filled(row.key) && filled(row.value)),
    nutrition: (["energyKcal", "protein", "carbohydrates", "fat"] as NutritionKey[]).every((k) => filled(v.nutrition[k])),
  };
  return { done: sections.filter((s) => checks[s]), sections };
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

/**
 * The attributes to save. With variants, each attribute keeps only the values some variant uses, so shoppers
 * are never offered an option nobody sells.
 */
export function savedAttributes(attributes: VariantAttribute[], variants: VariantDraft[]): ProductAttribute[] {
  return attributes
    .map((a) => {
      const declared = Array.from(new Set(a.values.map((v) => v.trim()).filter(Boolean)));
      if (variants.length === 0) return { name: a.name.trim(), values: declared };
      const used = new Set(variants.map((v) => optionValue(v, a.id)).filter(Boolean));
      return { name: a.name.trim(), values: declared.filter((v) => used.has(v)) };
    })
    .filter((a) => a.name && a.values.length > 0);
}

const num = (text: string): number | null => {
  const n = numberOrNull(text);
  return finite(n) ? n : null;
};

/**
 * The `variants` field of the add/update request, in display order. `resolveImage` turns a gallery ref into the
 * saved URL (or null when the image is gone). A blank selling price resolves to the product's default price.
 */
export function variantsPayload(
  attributes: VariantAttribute[],
  variants: VariantDraft[],
  {
    defaultPrice,
    resolveImage,
    productName = "",
  }: { defaultPrice: number | string; resolveImage: (ref: string) => string | null; productName?: string }
): VariantPayload[] {
  const named = namedAttributes(attributes);
  return variants.map((v, position) => {
    const options = named
      .map((a) => ({ name: a.name.trim(), value: optionValue(v, a.id) }))
      .filter((o) => o.value);
    const label = options.map((o) => o.value).join(VARIANT_SEPARATOR);
    return {
      options,
      optionValues: Object.fromEntries(options.map((o) => [o.name, o.value])),
      label,
      // No title of its own: the variant is sold under the product name
      title: v.title.trim() || productName.trim() || label,
      sku: v.sku.trim(),
      barcode: v.barcode.trim(),
      status: v.status,
      isDefault: v.isDefault,
      position,
      images: v.imageIds.map(resolveImage).filter((url): url is string => Boolean(url)),
      mrp: num(v.mrp),
      sellingPrice: effectiveSellingPrice(v, defaultPrice),
      costPrice: num(v.costPrice),
      gstRate: num(v.gstRate),
      hsnCode: v.hsnCode.trim(),
      priceIncludesTax: v.priceIncludesTax,
      stock: num(v.stock),
      lowStockThreshold: num(v.lowStockThreshold),
      trackInventory: v.trackInventory,
      allowBackorder: v.allowBackorder,
      minOrderQty: num(v.minOrderQty),
      maxOrderQty: num(v.maxOrderQty),
      warehouse: v.warehouse.trim(),
      netWeight: num(v.netWeight),
      netWeightUnit: v.netWeightUnit,
      shippingWeight: num(v.shippingWeight),
      dimensions: { length: num(v.length), width: num(v.width), height: num(v.height) },
      packSize: num(v.packSize),
      shortDescription: v.shortDescription.trim(),
      highlights: v.highlights.map((h) => h.trim()).filter(Boolean),
      specs: v.specs.map((r) => ({ key: r.key.trim(), value: r.value.trim() })).filter((r) => r.key || r.value),
      nutrition: Object.fromEntries(NUTRITION_FIELDS.map(({ key }) => [key, num(v.nutrition[key])])),
    };
  });
}

// ---------------------------------------------------------------------------
// Loading (including variants saved before the full record existed)
// ---------------------------------------------------------------------------

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const isWeightUnit = (u: unknown): u is WeightUnit => typeof u === "string" && (WEIGHT_UNITS as string[]).includes(u);

/** Editor attributes for a product's saved attributes. */
export const attributesFromProduct = (attributes: ProductAttribute[]): VariantAttribute[] =>
  attributes.map((a) => createAttribute(a.name, [...(a.values || [])]));

/**
 * Form variants for a product's saved variants. Old variants (only options, price, stock, SKU and images)
 * get defaults for everything else: active, the first one default, and the product cover as their image when
 * none was picked, which is what the storefront showed for them. New-style variants keep an empty image list.
 */
export function variantsFromProduct(
  saved: ProductVariant[],
  attributes: VariantAttribute[],
  { coverRef, productName = "" }: { coverRef?: string; productName?: string } = {}
): VariantDraft[] {
  const sorted = [...saved]
    .map((pv, i) => ({ pv, i }))
    .sort((a, b) => (a.pv.position ?? a.i) - (b.pv.position ?? b.i) || a.i - b.i)
    .map(({ pv }) => pv);
  const drafts = sorted.map((pv) => {
    const options = Array.isArray(pv.options) ? pv.options : [];
    const optionValues: Record<string, string> = {};
    for (const a of attributes) {
      const value = options.find((o) => o.name === a.name)?.value;
      if (value) optionValues[a.id] = value;
    }
    const nutrition = emptyNutrition();
    for (const { key } of NUTRITION_FIELDS) nutrition[key] = text(pv.nutrition?.[key]);
    const images = Array.isArray(pv.images) ? pv.images.filter(Boolean) : [];
    const draft = createVariant({
      optionValues,
      sku: pv.sku || "",
      barcode: pv.barcode || "",
      status: pv.status === "draft" || pv.status === "hidden" ? pv.status : "active",
      isDefault: pv.isDefault === true,
      // Only legacy variants (saved before status existed) fall back to the cover, as the storefront did for them
      imageIds: images.length > 0 ? images : !pv.status && coverRef ? [coverRef] : [],
      mrp: text(pv.mrp),
      sellingPrice: text(pv.price),
      costPrice: text(pv.costPrice),
      gstRate: pv.gstRate === null || pv.gstRate === undefined ? "" : String(pv.gstRate),
      hsnCode: pv.hsnCode || "",
      priceIncludesTax: pv.priceIncludesTax ?? true,
      stock: text(pv.stock ?? 0),
      lowStockThreshold: text(pv.lowStockThreshold ?? 5),
      trackInventory: pv.trackInventory ?? true,
      allowBackorder: pv.allowBackorder ?? false,
      minOrderQty: text(pv.minOrderQty ?? 1),
      maxOrderQty: text(pv.maxOrderQty),
      warehouse: pv.warehouse || "",
      netWeight: text(pv.netWeight),
      netWeightUnit: isWeightUnit(pv.netWeightUnit) ? pv.netWeightUnit : "g",
      shippingWeight: text(pv.shippingWeight),
      length: text(pv.dimensions?.length),
      width: text(pv.dimensions?.width),
      height: text(pv.dimensions?.height),
      packSize: text(pv.packSize),
      shortDescription: pv.shortDescription || "",
      highlights: Array.isArray(pv.highlights) ? [...pv.highlights] : [],
      specs: (pv.specs || []).map((r) => createSpecRow(r.key, r.value)),
      nutrition,
    });
    // A saved title that is just the product name or the option values was never typed: show it blank
    const saved = (pv.title || "").trim();
    const generated = [productName.trim(), (pv.label || "").trim(), autoTitle(draft, attributes)];
    const title = saved && !generated.includes(saved) ? saved : "";
    return { ...draft, title, titleEdited: title !== "" };
  });
  return ensureSingleDefault(drafts);
}

/**
 * Variants for a product that still uses per-option price adjustments and photos: each combination gets
 * base price + its adjustments and the first linked photo. Stock comes from per-size stock when Size is the
 * only attribute; otherwise the total is split evenly, which the admin should check.
 */
export function variantsFromLegacy(product: Product, attributes: VariantAttribute[], { coverRef }: { coverRef?: string } = {}): VariantDraft[] {
  const combos = combinations(attributes);
  const usable = usableAttributes(attributes);
  const base = Number(product.price) || 0;
  const total = Math.max(0, Math.floor(Number(product.stock ?? 50)));
  const onlySize = usable.length === 1 && /^sizes?$/i.test(usable[0].name);
  const sizeStock = product.sizeStock || {};
  const picks = (values: Record<string, string>, attribute: string, value: string) =>
    usable.some((a) => a.name === attribute && values[a.id] === value);

  const drafts = combos.map((optionValues, i) => {
    const delta = (product.variantPrices || []).reduce(
      (sum, vp) => (picks(optionValues, vp.attribute, vp.value) ? sum + (Number(vp.priceDelta) || 0) : sum),
      0
    );
    const link = (product.variantImages || []).find((l) => picks(optionValues, l.attribute, l.value));
    const sizeValue = onlySize ? optionValues[usable[0].id] : "";
    const stock =
      onlySize && sizeStock[sizeValue] !== undefined
        ? sizeStock[sizeValue]
        : Math.floor(total / combos.length) + (i === 0 ? total % combos.length : 0);
    return withAutoTitle(
      createVariant({
        optionValues,
        sellingPrice: delta === 0 ? "" : String(Math.max(0, roundMoney(base + delta))),
        stock: String(stock),
        imageIds: link ? [link.image] : coverRef ? [coverRef] : [],
      }),
      attributes
    );
  });
  return ensureSingleDefault(drafts);
}
