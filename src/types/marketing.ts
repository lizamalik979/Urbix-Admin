/** GET /api/v1/product/:id/marketing?range=… — the product marketing report (see docs/API_ROUTES.md 6.7). */

export type MarketingRange = '7d' | '30d' | '90d' | '12m' | 'all';
export type MarketingBucket = 'day' | 'week' | 'month';

export interface MarketingTotals {
  /** Orders created at checkout that contain the product (paid or not). */
  checkouts: number;
  paidOrders: number;
  unitsSold: number;
  /** Paid revenue from this product's lines (₹). */
  revenue: number;
  /** Checkouts never paid and closed by the system (payment window expired). */
  abandoned: number;
  awaitingPayment: number;
  cancelledAfterPayment: number;
  refunded: number;
  delivered: number;
  buyers: number;
  couponOrders: number;
  /** Order discounts shared out to this product's lines by value (₹). */
  discountGiven: number;
  /** Average grand total of paid orders that include the product (₹). */
  avgBasketValue: number;
  avgUnitsPerOrder: number;
}

export interface MarketingNamedFigure {
  name: string;
  revenue: number;
  units: number;
  orders: number;
}

export interface MarketingReviewFigures {
  count: number;
  average: number;
  positive: number;
  negative: number;
}

export interface MarketingSeriesPoint {
  /** YYYY-MM-DD (day, or the Monday of a week) or YYYY-MM (month). */
  key: string;
  revenue: number;
  units: number;
  orders: number;
}

export interface MarketingReport {
  generatedAt: string;
  range: MarketingRange;
  timeZone: string;
  period: { start: string; end: string; previousStart: string | null; bucket: MarketingBucket; days: number };
  product: {
    _id: string;
    name: string;
    image: string | null;
    category: string;
    price: number;
    discount: number;
    effectivePrice: number;
    stock: number;
    bestseller: boolean;
    createdAt: string | null;
  };
  kpis: { current: MarketingTotals; previous: MarketingTotals | null };
  /** Wishlist and cart figures are live counts (now), the rest are for the period. */
  funnel: { wishlisted: number; inCarts: number; cartUnits: number; checkouts: number; paid: number; delivered: number };
  series: MarketingSeriesPoint[];
  geography: { states: MarketingNamedFigure[]; cities: MarketingNamedFigure[] };
  coupons: { code: string; orders: number; revenue: number; discount: number }[];
  pricePoints: { price: number; units: number; revenue: number; orders: number }[];
  /** weekday: Monday first (7 entries); hour: 0–23 in the store's time zone. */
  timing: { weekday: { orders: number; units: number }[]; hour: { orders: number; units: number }[] };
  crossSell: { productId: string; name: string; image: string | null; orders: number; units: number }[];
  customers: { buyers: number; newToStore: number; returning: number; buyersAllTime: number; repeatBuyersAllTime: number };
  reviews: { current: MarketingReviewFigures; previous: MarketingReviewFigures | null; allTime: { count: number; average: number } };
  category: {
    name: string;
    /** 1 = best seller in the category for the period; null when it sold nothing. */
    rank: number | null;
    sellers: number;
    products: number;
    productRevenue: number;
    categoryRevenue: number;
    /** Percent of the category's revenue. */
    share: number;
  };
  inventory: { stock: number; dailyVelocity: number; daysOfCover: number | null };
}
