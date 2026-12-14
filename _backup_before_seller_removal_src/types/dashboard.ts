import type { ImageSource } from './order';

/** Date-range presets offered by the dashboard header. */
export type DateRangeOption = 'today' | '7days' | '30days' | 'quarter' | 'custom';

/** Start / end of a custom range, as `YYYY-MM-DD` strings from date inputs ('' when unset). */
export interface CustomDateRange {
  start: string;
  end: string;
}

/** Bucket size of the revenue / orders chart. */
export type ChartTimeframe = 'daily' | 'weekly' | 'monthly';

/** One month of the dashboard endpoint's `monthlySales` aggregation. */
export interface MonthlySalesEntry {
  /** Month key, `YYYY-MM`. */
  _id: string;
  revenue?: number;
  orders?: number;
}

/** POST /api/v1/order/dashboard `data` (only the fields the dashboard reads are required to be meaningful). */
export interface DashboardStats {
  totalRevenue?: number;
  totalOrders?: number;
  deliveredOrders?: number;
  pendingOrders?: number;
  totalProducts?: number;
  totalUsers?: number;
  paymentDistribution?: { razorpay?: number; cod?: number; stripe?: number };
  monthlySales?: MonthlySalesEntry[];
}

export interface DashboardStatsResponse {
  success: boolean;
  message?: string;
  data: DashboardStats;
}

/**
 * The subset of a catalog product the dashboard uses (product list, low-stock alerts, restock modal).
 * Deliberately minimal; the full product type lives in types/product.ts.
 */
export interface DashboardProduct {
  _id: string;
  name: string;
  price?: number;
  category?: string;
  subCategory?: string;
  stock?: number;
  image?: ImageSource;
  attributes?: unknown[];
}

/** GET /api/v1/product/list: `data` is either the array or wrapped in `{ products }`. */
export interface DashboardProductListResponse {
  success: boolean;
  message?: string;
  data?: DashboardProduct[] | { products?: DashboardProduct[] };
}

/** GET /api/v1/user/2fa/status */
export interface TwoFactorStatusResponse {
  success: boolean;
  message?: string;
  data?: { twoFactorEnabled?: boolean };
}

/** GET /api/v1/review/admin/list (only the counts are used here). */
export interface ReviewListCountsResponse {
  success: boolean;
  message?: string;
  data?: { counts?: { all?: number; pending?: number; approved?: number; rejected?: number } };
}

/** KPI values computed on the dashboard page and shown by KpiCardsSection. */
export interface DashboardMetrics {
  totalRevenue: number;
  prevRevenue: number;
  revenueChange: number;
  revenueSparkline: number[];

  totalOrders: number;
  prevOrders: number;
  ordersChange: number;
  pendingOrders: number;
  processingOrders: number;
  deliveredOrders: number;
  ordersSparkline: number[];

  aov: number;
  prevAov: number;
  aovChange: number;
  aovSparkline: number[];

  conversionRate: number;
  prevConversionRate: number;
  conversionChange: number;
  totalVisits: number;

  totalUsers: number;
  newUsers: number;
  returningUsers: number;
}

/** One bucket of the dual-axis revenue / orders chart. */
export interface ChartDataPoint {
  label: string;
  revenue: number;
  orders: number;
}

export interface PaymentChannelStats {
  count: number;
  amount: number;
  percent: number;
}

/** Payment-method split shown by the donut chart. */
export interface PaymentBreakdown {
  razorpay: PaymentChannelStats;
  cod: PaymentChannelStats;
  stripe?: PaymentChannelStats;
  total: number;
  totalAmount: number;
}

/** Orders per fulfillment bucket, for the pipeline card. */
export interface OrderStatusCounts {
  pending: number;
  processing: number;
  shipped: number;
  delivered: number;
  cancelled: number;
  returned: number;
  total: number;
}

/** A best-selling product row (aggregated from order items, or a catalog fallback). */
export interface TopProduct {
  _id?: string;
  name?: string;
  image?: ImageSource;
  unitsSold: number;
  revenue: number;
  stock?: number;
}

export interface CustomerInsights {
  newUsers: number;
  returningUsers: number;
  repeatRate: number;
  /** A `toFixed(1)` string when computed, or the number fallback. */
  avgOrdersPerUser: string | number;
  totalUsers: number;
}
