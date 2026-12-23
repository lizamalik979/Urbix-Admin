import type { ApiPagination } from './index';
import type { Transaction } from './transaction';

/**
 * Fulfillment statuses the backend stores (`Order.fulfillmentStatus`, mirrored by the `status` virtual).
 * Pending: awaiting payment (set at checkout; an admin never chooses it). Placed: paid, set automatically
 * when the payment is captured. Placed, Processing, Shipped: set by an admin, forward or back; Delivered is set by an admin too.
 * Cancelled: from any stage before Delivered. Delivered and Cancelled are final.
 */
export type FulfillmentStatus = 'Pending' | 'Placed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';

/**
 * A status value as it may appear on an order record: a known status or something unexpected.
 * The `string & {}` arm keeps editor suggestions for the known values while accepting any string.
 */
export type OrderStatusValue = FulfillmentStatus | (string & {});

/**
 * Payment statuses the backend stores (`Order.paymentStatus`).
 * Unpaid: waiting for payment (and on older cash-on-delivery orders until delivery). Paid: captured.
 * Refunded: the whole amount was refunded in the Razorpay dashboard (recorded by the refund webhook).
 * A partial refund leaves the order Paid; the refunded amount is on its payment record.
 */
export type PaymentStatus = 'Unpaid' | 'Paid' | 'Refunded';

/** Image reference as stored on products / order items: a URL, a static-import object, or a list of either. */
export type ImageSource = string | { src: string } | ImageSource[];

/** Shipping address embedded on an order (`shippingAddress`, also exposed as the `address` virtual). */
export interface OrderAddress {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  street?: string;
  city?: string;
  state?: string;
  zipcode?: string;
  country?: string;
}

/** Product fields the order list populates onto `items[].productId`. */
export interface OrderItemProductRef {
  _id?: string;
  name?: string;
  category?: string;
  price?: number;
  image?: ImageSource;
  /** Current stock (the admin order list includes it). */
  stock?: number;
}

/** One line item on an order. */
export interface OrderItem {
  _id?: string;
  /** An id string, or the populated product when the list endpoint populates it. */
  productId?: string | OrderItemProductRef | null;
  variantId?: string | null;
  name?: string;
  category?: string;
  size?: string | null;
  image?: ImageSource;
  quantity?: number;
  priceAtTimeOfPurchase?: number;
  /** Legacy price field on older records. */
  price?: number;
}

/** An order as returned by the order list / status endpoints (including backward-compat virtuals). */
export interface Order {
  _id: string;
  /** The order's reference: Razorpay's order id (order_…). Older orders have orderNumber instead. */
  razorpayOrderId?: string | null;
  orderNumber?: string;
  userId?: string;
  items?: OrderItem[];

  subTotal?: number;
  taxAmount?: number;
  shippingCost?: number;
  discountAmount?: number;
  grandTotal?: number;
  /** Virtual: same as grandTotal. */
  amount?: number;

  shippingAddress?: OrderAddress;
  /** Virtual: same as shippingAddress. */
  address?: OrderAddress;

  fulfillmentStatus?: OrderStatusValue;
  /** Virtual: same as fulfillmentStatus. */
  status?: OrderStatusValue;
  paymentStatus?: PaymentStatus;
  /** Virtual: paymentStatus === 'Paid'. */
  payment?: boolean;
  /** Virtual: method of the first linked payment (upi, card, …), else its provider, else 'Razorpay'. */
  paymentMethod?: string;
  paymentProvider?: string;

  /** Payment ledger records linked to this order (populated by the list endpoints), any order. */
  payments?: Transaction[];

  /** Paid after cancellation (or a refund failed): money must go back via the Razorpay dashboard. Cleared by a full refund. */
  requiresRefund?: boolean;
  /** Unpaid orders hold stock until this time; after it the sweeper cancels them. */
  reservationExpiresAt?: string | null;
  /** True once the order's stock has been given back (cancel / expiry / delete). */
  stockReleased?: boolean;
  /** 'system' (payment window expired, gateway failure) or 'admin'. */
  cancelledBy?: 'system' | 'admin' | null;

  coupon?: string;
  notes?: string;
  cancellationReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  /** Virtual: createdAt as epoch milliseconds. */
  date?: number;
}

/** GET /api/v1/order/list */
export interface OrderListResponse {
  success: boolean;
  message?: string;
  data?: Order[];
  pagination?: ApiPagination | null;
}

/** GET /api/v1/order/dashboard (only the fields the panels read). */
export interface OrderDashboardStats {
  totalRevenue?: number;
  totalOrders?: number;
  deliveredOrders?: number;
  /** Placed + Processing + Shipped (orders awaiting payment aren't counted). */
  pendingOrders?: number;
}

export interface OrderDashboardResponse {
  success: boolean;
  message?: string;
  data?: OrderDashboardStats;
}

/** POST /api/v1/order/status: `data` is the updated order (items / payments not populated). */
export interface OrderStatusUpdateResponse {
  success: boolean;
  message?: string;
  data?: Partial<Order>;
}

/** Mutations that only report success / failure (e.g. POST /api/v1/order/delete). */
export interface OrderMutationResponse {
  success: boolean;
  message?: string;
}
