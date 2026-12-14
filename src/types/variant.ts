/**
 * Form-side types for the variant editor (Add / Edit Product). Numbers are kept as the strings the inputs
 * hold ('' = not filled in) and converted when the product is saved; see lib/variants/model.ts.
 */

export type VariantStatus = "active" | "draft" | "hidden";

export type WeightUnit = "g" | "kg" | "ml" | "l" | "pcs";

/** The sections of an expanded variant card, in display order. */
export type SectionKey =
  | "identity"
  | "media"
  | "pricing"
  | "inventory"
  | "shipping"
  | "details"
  | "specs"
  | "nutrition";

export type NutritionKey =
  | "energyKcal"
  | "protein"
  | "carbohydrates"
  | "sugar"
  | "fat"
  | "saturatedFat"
  | "sodium";

/** Per 100 g; '' = not given. */
export type NutritionFacts = Record<NutritionKey, string>;

export interface SpecRow {
  /** Stable key for the row (not saved). */
  id: string;
  key: string;
  value: string;
}

/** An attribute (option group) in the editor, e.g. Weight: 150 g, 250 g. */
export interface VariantAttribute {
  /** Stable key (not saved): variants refer to attributes by it, so renaming one keeps their values. */
  id: string;
  name: string;
  values: string[];
}

/** One variant as the form edits it: a complete, independent product record. */
export interface VariantDraft {
  /** Stable key for the card (not saved). */
  id: string;

  // Identity
  /** Chosen value per attribute id; a missing key or '' means not chosen yet. */
  optionValues: Record<string, string>;
  title: string;
  /** False while the title follows the option values; true once the admin typed their own. */
  titleEdited: boolean;
  sku: string;
  barcode: string;
  status: VariantStatus;
  isDefault: boolean;

  // Media
  /** Gallery refs (an image URL, or `upload:<id>` for a file uploaded on save), in order; the first is the cover. */
  imageIds: string[];

  // Pricing & tax
  mrp: string;
  /** Blank means "use the product's default price". */
  sellingPrice: string;
  costPrice: string;
  /** '' (not set) or "0" | "5" | "12" | "18" | "28". */
  gstRate: string;
  hsnCode: string;
  priceIncludesTax: boolean;

  // Inventory
  stock: string;
  lowStockThreshold: string;
  trackInventory: boolean;
  allowBackorder: boolean;
  minOrderQty: string;
  maxOrderQty: string;
  warehouse: string;

  // Shipping / package
  netWeight: string;
  netWeightUnit: WeightUnit;
  /** Grams. */
  shippingWeight: string;
  /** Centimetres. */
  length: string;
  width: string;
  height: string;
  packSize: string;

  // Content overrides ('' / [] = use the product's)
  shortDescription: string;
  highlights: string[];

  // Specifications & nutrition
  specs: SpecRow[];
  nutrition: NutritionFacts;
}

/** What the variant editor holds: the attributes, the variants and a little UI state. */
export interface VariantEditorState {
  attributes: VariantAttribute[];
  variants: VariantDraft[];
  /** The one expanded card. */
  expandedId: string | null;
  /** Rows ticked for bulk editing. */
  selectedIds: string[];
  /** Scroll to this variant's section (set by the error summary); `nonce` re-triggers the same target. */
  focus: { variantId: string; section: SectionKey; nonce: number } | null;
}
