import type { ApiPagination } from "./index";

/**
 * Shared catalogue domain types: products, variants, images, categories and the
 * per-product insights payload returned by `/api/v1/product/insights/:id`.
 */

/**
 * A product image as returned by the backend. Normally a URL string (Hostinger uploads; older products may use Cloudinary);
 * the admin also tolerates image objects that carry a `src` (e.g. static imports).
 */
export type ProductImage = string | { src: string };

export type SpecWeightUnit = "g" | "kg" | "ml" | "l" | "pcs";

/** Product-level specifications shared by every variant, shown on the product page. */
export interface ProductSpecifications {
  /** Net weight or volume of one pack. */
  weight: number | null;
  weightUnit: SpecWeightUnit;
  /** As shown to shoppers, e.g. "2-3 people". */
  servings: string;
  /** e.g. "6 months from the date of packaging". */
  shelfLife: string;
  /** In label order. */
  ingredients: string[];
  /** Bullet points. */
  benefits: string[];
}

/** A selectable option group on a product, e.g. `{ name: "Size", values: ["S", "M"] }`. */
export interface ProductAttribute {
  name: string;
  values: string[];
}

/** Links one attribute value to the product image shown when a shopper picks it. */
export interface VariantImageLink {
  attribute: string;
  value: string;
  /** An image URL. While editing, `upload:<slot>` marks a picked file; it is swapped for the uploaded URL before saving. */
  image: string;
}

/** Price adjustment applied on top of the base price for one attribute value. */
export interface VariantPrice {
  attribute: string;
  value: string;
  priceDelta: number;
}

/**
 * One purchasable combination of option values, stored as a complete product record. Variants saved before
 * the full record existed only carry options, label, sku, price, stock and images; every other field is
 * optional here and defaulted when the form loads them (lib/variants/model.ts).
 */
export interface ProductVariant {
  /** One entry per product attribute, in attribute order (drafts may leave some out). */
  options: { name: string; value: string }[];
  /** Option values joined with " / " (e.g. "150g / Masala"); the cart and order key. */
  label: string;
  title?: string;
  sku?: string;
  barcode?: string;
  status?: "active" | "draft" | "hidden";
  isDefault?: boolean;
  position?: number;
  /** The selling price (null for incomplete drafts). Without an MRP the product discount applies to it. */
  price: number | null;
  mrp?: number | null;
  costPrice?: number | null;
  discountPercent?: number;
  gstRate?: number | null;
  hsnCode?: string;
  priceIncludesTax?: boolean;
  stock: number;
  lowStockThreshold?: number | null;
  trackInventory?: boolean;
  allowBackorder?: boolean;
  minOrderQty?: number | null;
  maxOrderQty?: number | null;
  warehouse?: string;
  netWeight?: number | null;
  netWeightUnit?: string;
  shippingWeight?: number | null;
  dimensions?: { length?: number | null; width?: number | null; height?: number | null };
  packSize?: number | null;
  shortDescription?: string;
  highlights?: string[];
  specs?: { key: string; value: string }[];
  nutrition?: Partial<Record<string, number | null>>;
  /** Product image URLs shown for this variant, in order; the first is its cover. */
  images: string[];
}

/** A variant as sent to `/product/add` and `/product/update`. */
export interface VariantPayload {
  options: { name: string; value: string }[];
  optionValues: Record<string, string>;
  label: string;
  title: string;
  sku: string;
  barcode: string;
  status: "active" | "draft" | "hidden";
  isDefault: boolean;
  position: number;
  images: string[];
  mrp: number | null;
  /** Blank in the form resolves to the product's default price (null when neither is set). */
  sellingPrice: number | null;
  costPrice: number | null;
  gstRate: number | null;
  hsnCode: string;
  priceIncludesTax: boolean;
  stock: number | null;
  lowStockThreshold: number | null;
  trackInventory: boolean;
  allowBackorder: boolean;
  minOrderQty: number | null;
  maxOrderQty: number | null;
  warehouse: string;
  netWeight: number | null;
  netWeightUnit: string;
  shippingWeight: number | null;
  dimensions: { length: number | null; width: number | null; height: number | null };
  packSize: number | null;
  shortDescription: string;
  highlights: string[];
  specs: { key: string; value: string }[];
  nutrition: Record<string, number | null>;
}

/** A gallery image offered to the variant photo picker. */
export interface VariantPickerImage {
  /** Existing image URL or `upload:<slot>` for a file uploaded on save. */
  ref: string;
  /** URL used to render the thumbnail (remote URL or `blob:` object URL). */
  src: string;
  label: string;
  /** "product": one of the product's images; "variant": uploaded for a variant only. Defaults to product. */
  source?: "product" | "variant";
}

/**
 * One image in the product image editor: an image already stored on the server, or a picked file
 * that is uploaded when the product is saved. Order matters; the first image is the cover.
 */
export type GalleryImage =
  | { id: string; kind: "existing"; url: string }
  | { id: string; kind: "new"; file: File; previewUrl: string };

/** A category from `/api/v1/category`. */
export interface Category {
  _id: string;
  name: string;
}

/** Product document as returned by the product list/detail endpoints. */
export interface Product {
  _id: string;
  name: string;
  description?: string;
  price: number;
  /** Percentage discount (0–100). Older documents may omit it; treat missing as 0. */
  discount: number;
  /** Units in stock; the admin treats a missing value as 50. */
  stock?: number;
  category: string;
  bestseller?: boolean;
  /** Legacy size list (mirrors the "Size" attribute). */
  sizes?: string[];
  sizeStock?: Record<string, number>;
  attributes?: ProductAttribute[];
  variantImages?: VariantImageLink[];
  variantPrices?: VariantPrice[];
  /** When non-empty, `price` is the cheapest variant price and `stock` their total. */
  variants?: ProductVariant[];
  /** Missing on products saved before specifications existed. */
  specifications?: Partial<ProductSpecifications> | null;
  image?: ProductImage[];
  /** Creation time, epoch milliseconds. */
  date?: number;
}

/* ------------------------------------------------------------------ */
/* Product insights (`/api/v1/product/insights/:id`)                   */
/* ------------------------------------------------------------------ */

export interface PaymentMethodBreakdown {
  count?: number;
  units?: number;
  revenue?: number;
}

export interface ProductInsightsOrder {
  orderId?: string;
  date?: number | string;
  customer?: {
    name?: string;
    city?: string;
  };
  /** Human-readable size/quantity summary, e.g. "M x2, L x1". */
  sizes?: string;
  quantity?: number;
  subtotal?: number;
  payment?: boolean;
  paymentMethod?: string;
  status?: string;
}

export interface ProductSalesInsights {
  totalOrders: number;
  totalUnitsOrdered: number;
  totalUnitsSold: number;
  pendingUnits: number;
  totalRevenue: number;
  potentialRevenue: number;
  /** Orders per order stage: Placed, Processing, Shipped, Delivered, Cancelled. */
  statusBreakdown: Record<string, number>;
  /** Orders per stored fulfillment status: the stages plus Pending (awaiting payment). */
  fulfillmentBreakdown?: Record<string, number>;
  /** Units ordered per size. */
  sizeBreakdown: Record<string, number>;
  /** Keyed by payment method ("Razorpay", "COD", …). */
  paymentBreakdown: Record<string, PaymentMethodBreakdown>;
  recentOrders: ProductInsightsOrder[];
  monthlySales: unknown[];
}

export interface ProductInventoryInsights {
  currentStock: number;
  sizeStock: Record<string, number>;
  /** Per-variant stock, for products with variants. */
  variantStock?: {
    label: string;
    title?: string;
    sku: string;
    status?: string;
    price: number | null;
    stock: number;
    lowStockThreshold?: number;
  }[];
  stockStatus: string;
  sellThroughRate: number;
  totalInventoryHandled: number;
}

export interface ProductReview {
  _id: string;
  rating: number;
  userName?: string;
  title?: string;
  comment?: string;
  verifiedPurchase?: boolean;
  createdAt?: string;
}

export interface ProductReviewStats {
  totalReviews: number;
  averageRating: number;
  /** Review count per star (1–5). */
  breakdown: Record<number, number>;
  /** Percentage of reviews per star (1–5). */
  breakdownPercentages: Record<number, number>;
}

export interface ProductReviewsInsights {
  stats: ProductReviewStats;
  items: ProductReview[];
}

export interface ProductInsights {
  sales: ProductSalesInsights;
  inventory: ProductInventoryInsights;
  reviews: ProductReviewsInsights;
}

/** GET /api/v1/product/list with `page` or `cursor`: one page of products. */
export interface ProductPageResponse {
  success: boolean;
  message?: string;
  data?: Product[];
  pagination?: ApiPagination;
}

/** GET /api/v1/product/:id/edit (admin): one product with every editable field. */
export interface ProductEditResponse {
  success: boolean;
  message?: string;
  data?: Product;
}

/** One category's figures in GET /api/v1/product/stats. `category` is the name products store. */
export interface CategoryProductStats {
  category: string;
  total: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  /** Units on hand (negative stock counts as 0). */
  units: number;
  /** Lowest / highest price after the product-wide discount. */
  minPrice: number | null;
  maxPrice: number | null;
  /** Up to 4 products in name order, for thumbnails. */
  preview: { _id: string; name: string; image?: ProductImage }[];
}

/** GET /api/v1/product/stats?lowStock=N (admin) */
export interface ProductStatsResponse {
  success: boolean;
  message?: string;
  data?: {
    lowStock: number;
    totals: { all: number; inStock: number; lowStock: number; outOfStock: number; onSale: number; bestseller: number };
    byCategory: CategoryProductStats[];
  };
}
