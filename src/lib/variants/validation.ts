import type { SectionKey, VariantAttribute, VariantDraft } from "../../types/variant";
import {
  GST_RATES,
  MAX_VARIANTS,
  NUTRITION_FIELDS,
  comboKey,
  displayTitle,
  effectiveSellingPrice,
  namedAttributes,
  numberOrNull,
  optionValue,
} from "./model";

/**
 * Variant validation, shared by the inline field errors, the row-header red dots, the summary above the form
 * and the Publish button. Mirrors the backend's utils/productVariants.ts, which re-checks everything (plus
 * catalogue-wide SKU uniqueness) and reports its problems in the same shape.
 *
 * Drafts and hidden variants may be incomplete: they only get "invalid" issues (bad numbers, duplicates…).
 * Active variants also get "required" issues. Required issues are shown once the admin tries to publish;
 * invalid ones straight away.
 */

export type IssueKind = "required" | "invalid";

export interface FieldIssue {
  /** Form field: a VariantDraft key, `optionValues.<attributeId>` or `nutrition.<key>`. */
  field: string;
  section: SectionKey;
  message: string;
  kind: IssueKind;
}

export interface ProductIssue {
  message: string;
  variantId?: string;
  section?: SectionKey;
}

export interface ValidationResult {
  /** Issues per variant id. Variants without issues have no entry. */
  byVariant: Record<string, FieldIssue[]>;
  /** Problems with the attributes or the variant list as a whole. */
  product: ProductIssue[];
}

const FIELD_SECTIONS: Record<string, SectionKey> = {
  optionValues: "identity",
  title: "identity",
  sku: "identity",
  barcode: "identity",
  status: "identity",
  isDefault: "identity",
  imageIds: "media",
  images: "media",
  mrp: "pricing",
  sellingPrice: "pricing",
  costPrice: "pricing",
  gstRate: "pricing",
  hsnCode: "pricing",
  stock: "inventory",
  lowStockThreshold: "inventory",
  minOrderQty: "inventory",
  maxOrderQty: "inventory",
  warehouse: "inventory",
  netWeight: "shipping",
  netWeightUnit: "shipping",
  shippingWeight: "shipping",
  length: "shipping",
  width: "shipping",
  height: "shipping",
  packSize: "shipping",
  shortDescription: "details",
  highlights: "details",
  specs: "specs",
  nutrition: "nutrition",
};

/** The section a field lives in ("optionValues.x" → identity, "nutrition.fat" → nutrition). */
export const fieldSection = (field: string): SectionKey => FIELD_SECTIONS[field.split(".")[0]] ?? "identity";

const HSN_PATTERN = /^\d{4,8}$/;
const BARCODE_PATTERN = /^(\d{8}|\d{12,14})$/;
/** Option text the backend rejects: "." and "/" break cart keys and labels, "$" starts a Mongo operator. */
const UNSAFE_OPTION = (text: string) => text.includes(".") || text.includes("/") || text.startsWith("$");

interface NumberRule {
  field: keyof VariantDraft;
  integer?: boolean;
  min?: number;
}

const NUMBER_RULES: NumberRule[] = [
  { field: "mrp" },
  { field: "sellingPrice" },
  { field: "costPrice" },
  { field: "stock", integer: true },
  { field: "lowStockThreshold", integer: true },
  { field: "minOrderQty", integer: true, min: 1 },
  { field: "maxOrderQty", integer: true, min: 1 },
  { field: "netWeight" },
  { field: "shippingWeight" },
  { field: "length" },
  { field: "width" },
  { field: "height" },
  { field: "packSize", integer: true, min: 1 },
];

function numberProblem(raw: string, { integer = false, min = 0 }: { integer?: boolean; min?: number }): string | null {
  const n = numberOrNull(raw);
  if (n === null) return null;
  if (!Number.isFinite(n)) return "Must be a number";
  if (n < 0) return "Can't be negative";
  if (integer && !Number.isInteger(n)) return "Must be a whole number";
  if (n < min) return `Must be at least ${min}`;
  return null;
}

/** Validates the attributes and every variant. */
export function validateVariants(
  attributes: VariantAttribute[],
  variants: VariantDraft[],
  { defaultPrice, knownImages }: { defaultPrice: number | string; knownImages?: Set<string> }
): ValidationResult {
  const byVariant: Record<string, FieldIssue[]> = {};
  const product: ProductIssue[] = [];
  const named = namedAttributes(attributes);

  // ---- Attributes ----
  const names = new Map<string, number>();
  attributes.forEach((a, i) => {
    const name = a.name.trim();
    if (!name) {
      if (a.values.some((v) => v.trim())) product.push({ message: `Attribute ${i + 1} has values but no name` });
      return;
    }
    const key = name.toLowerCase();
    if (names.has(key)) product.push({ message: `Two attributes are called "${name}"` });
    names.set(key, i);
    if (UNSAFE_OPTION(name)) product.push({ message: `Attribute name "${name}" can't contain "." or "/" or start with "$"` });
    for (const value of a.values) {
      if (UNSAFE_OPTION(value)) product.push({ message: `${name} "${value}" can't contain "." or "/" or start with "$" (write 1,5L or 1-5L)` });
      if (value.length > 60) product.push({ message: `${name} "${value.slice(0, 20)}…" is too long (max 60 characters)` });
    }
  });
  if (variants.length > MAX_VARIANTS) product.push({ message: `A product can have at most ${MAX_VARIANTS} variants` });
  if (variants.length > 0 && named.length === 0) product.push({ message: "Add an attribute (e.g. Weight) for the variants" });

  // ---- Each variant ----
  const combos = new Map<string, VariantDraft>();
  const skus = new Map<string, VariantDraft>();
  variants.forEach((v) => {
    const issues: FieldIssue[] = [];
    const add = (field: string, message: string, kind: IssueKind = "invalid") =>
      issues.push({ field, section: fieldSection(field), message, kind });
    const active = v.status === "active";

    // Identity
    if (active) {
      for (const a of named) if (!optionValue(v, a.id)) add(`optionValues.${a.id}`, `Choose a ${a.name.trim()}`, "required");
    }
    const key = comboKey(v, attributes);
    if (key !== null) {
      const first = combos.get(key);
      if (first) add("optionValues", `Same options as variant ${variants.indexOf(first) + 1} (${displayTitle(first, attributes)})`);
      else combos.set(key, v);
    }
    if (v.title.length > 200) add("title", "At most 200 characters");
    const sku = v.sku.trim();
    if (sku.length > 60) add("sku", "At most 60 characters");
    if (sku) {
      const first = skus.get(sku.toLowerCase());
      if (first) add("sku", `Variant ${variants.indexOf(first) + 1} already uses this SKU`);
      else skus.set(sku.toLowerCase(), v);
    }
    if (v.barcode.trim() && !BARCODE_PATTERN.test(v.barcode.trim())) add("barcode", "Use an 8, 12, 13 or 14 digit EAN/UPC");

    // Media
    const images = knownImages ? v.imageIds.filter((r) => knownImages.has(r)) : v.imageIds;
    if (active && images.length === 0) add("imageIds", "Pick at least one image", "required");

    // Numbers
    for (const rule of NUMBER_RULES) {
      const problem = numberProblem(String(v[rule.field] ?? ""), rule);
      if (problem) add(rule.field, problem);
    }
    for (const { key: k } of NUTRITION_FIELDS) {
      const problem = numberProblem(v.nutrition[k], {});
      if (problem) add(`nutrition.${k}`, problem);
    }

    // Pricing
    const selling = effectiveSellingPrice(v, defaultPrice);
    const mrp = numberOrNull(v.mrp);
    if (active && !issues.some((i) => i.field === "sellingPrice") && !(selling !== null && selling > 0)) {
      add("sellingPrice", "Set a selling price, or a default price for the product", "required");
    }
    if (selling !== null && mrp !== null && Number.isFinite(mrp) && mrp > 0 && selling > mrp) {
      add("sellingPrice", "Selling price can't be more than the MRP");
    }
    if (v.gstRate && !(GST_RATES as readonly string[]).includes(v.gstRate)) add("gstRate", "GST must be 0, 5, 12, 18 or 28%");
    if (v.hsnCode.trim() && !HSN_PATTERN.test(v.hsnCode.trim())) add("hsnCode", "HSN codes are 4 to 8 digits");

    // Inventory
    if (active && v.trackInventory && v.stock.trim() === "") add("stock", "Enter the stock (0 is fine)", "required");
    const minQ = numberOrNull(v.minOrderQty);
    const maxQ = numberOrNull(v.maxOrderQty);
    if (minQ !== null && maxQ !== null && Number.isFinite(minQ) && Number.isFinite(maxQ) && minQ > maxQ) {
      add("maxOrderQty", "Can't be below the minimum order quantity");
    }

    // Details & specs
    if (v.shortDescription.length > 500) add("shortDescription", "At most 500 characters");
    if (v.highlights.length > 10) add("highlights", "At most 10 highlights");
    if (v.highlights.some((h) => h.length > 120)) add("highlights", "Each highlight can be at most 120 characters");
    if (v.specs.some((r) => !r.key.trim() && r.value.trim())) add("specs", "Every specification with a value needs a name");
    if (v.specs.filter((r) => r.key.trim()).length > 40) add("specs", "At most 40 specifications");

    if (issues.length > 0) byVariant[v.id] = issues;
  });

  // ---- Default ----
  if (variants.length > 0) {
    const defaults = variants.filter((v) => v.isDefault);
    if (defaults.length !== 1) {
      product.push({ message: defaults.length === 0 ? "Mark one variant as the default" : "Only one variant can be the default" });
    } else if (defaults[0].status !== "active" && variants.some((v) => v.status === "active")) {
      const d = defaults[0];
      (byVariant[d.id] ||= []).push({ field: "isDefault", section: "identity", message: "The default variant must be active", kind: "invalid" });
    }
  }

  return { byVariant, product };
}

/** True when the product can't be published. */
export const hasBlockingIssues = (result: ValidationResult) =>
  result.product.length > 0 || Object.keys(result.byVariant).length > 0;

/** The issues to show now: invalid ones always, required ones once the admin has tried to publish. */
export const visibleIssues = (issues: FieldIssue[] | undefined, showRequired: boolean): FieldIssue[] =>
  (issues || []).filter((i) => showRequired || i.kind === "invalid");

/** The first visible message for a field, for the inline error under it. */
export const issueFor = (issues: FieldIssue[], field: string): string | undefined =>
  issues.find((i) => i.field === field)?.message;

/** One problem reported by the backend: `{ index, field, message }` (see the backend's utils/productVariants.ts). */
export interface ServerVariantIssue {
  index: number;
  field: string;
  message: string;
}

/**
 * Turns the backend's variant problems into form issues: indexes become variant ids (the request sends the
 * variants in display order) and `optionValues.<attribute name>` becomes `optionValues.<attribute id>`.
 */
export function issuesFromServer(
  errors: unknown,
  attributes: VariantAttribute[],
  variants: VariantDraft[]
): ValidationResult {
  const result: ValidationResult = { byVariant: {}, product: [] };
  if (!Array.isArray(errors)) return result;
  for (const raw of errors) {
    if (!raw || typeof raw !== "object") continue;
    const { index, field, message } = raw as Partial<ServerVariantIssue>;
    if (typeof message !== "string") continue;
    const variant = typeof index === "number" ? variants[index] : undefined;
    if (!variant) {
      result.product.push({ message });
      continue;
    }
    let formField = typeof field === "string" ? field : "optionValues";
    if (formField === "images") formField = "imageIds";
    if (formField.startsWith("optionValues.")) {
      const name = formField.slice("optionValues.".length);
      const attr = attributes.find((a) => a.name.trim() === name);
      formField = attr ? `optionValues.${attr.id}` : "optionValues";
    }
    (result.byVariant[variant.id] ||= []).push({ field: formField, section: fieldSection(formField), message, kind: "invalid" });
  }
  return result;
}

/** Both results together (client checks plus what the server reported). */
export function mergeResults(a: ValidationResult, b: ValidationResult): ValidationResult {
  const byVariant: Record<string, FieldIssue[]> = { ...a.byVariant };
  for (const [id, issues] of Object.entries(b.byVariant)) byVariant[id] = [...(byVariant[id] || []), ...issues];
  return { byVariant, product: [...a.product, ...b.product] };
}
