/**
 * Shared catalogue domain types: products, variants, images, categories and the
 * per-product insights payload returned by `/api/v1/product/insights/:id`.
 */

/**
 * A product image as returned by the backend. Normally a Cloudinary URL string;
 * the admin also tolerates image objects that carry a `src` (e.g. static imports).
 */
export type ProductImage = string | { src: string };

/** A selectable option group on a product, e.g. `{ name: "Size", values: ["S", "M"] }`. */
export interface ProductAttribute {
  name: string;
  values: string[];
}

/** Links one attribute value to the product image shown when a shopper picks it. */
export interface VariantImageLink {
  attribute: string;
  value: string;
  /** An existing image URL, or `upload:<slot>` for a file uploaded in the same request. */
  image: string;
}

/** Price adjustment applied on top of the base price for one attribute value. */
export interface VariantPrice {
  attribute: string;
  value: string;
  priceDelta: number;
}

/** An image option offered by the variant image picker. */
export interface VariantPickerImage {
  /** Existing image URL or `upload:<slot>`; stored in `VariantImageLink.image`. */
  ref: string;
  /** URL used to render the thumbnail (remote URL or `blob:` object URL). */
  src: string;
  label: string;
}

/** Minimal populated reference to a parent category. */
export interface CategoryRef {
  _id: string;
  name: string;
}

/** A category or sub-category from `/api/v1/category` (sub-categories have a parent). */
export interface Category {
  _id: string;
  name: string;
  /** Parent id, or the populated parent; absent/null for top-level categories. */
  parentCategory?: string | CategoryRef | null;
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
  subCategory?: string;
  bestseller?: boolean;
  /** Legacy size list (mirrors the "Size" attribute). */
  sizes?: string[];
  sizeStock?: Record<string, number>;
  attributes?: ProductAttribute[];
  variantImages?: VariantImageLink[];
  variantPrices?: VariantPrice[];
  image?: ProductImage[];
  /** Creation time, epoch milliseconds. */
  date?: number;
  sellerId?: string;
  storeName?: string;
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
  /** Units per order status, keyed by status name ("Order Placed", "Shipped", …). */
  statusBreakdown: Record<string, number>;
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
