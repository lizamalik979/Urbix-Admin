import type { ApiPagination } from './index';

/** Fulfillment statuses the backend stores (`Order.fulfillmentStatus`, mirrored by the `status` virtual). */
export type FulfillmentStatus = 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';

/** Labels some older records / clients still use in place of a FulfillmentStatus. */
export type LegacyFulfillmentStatus = 'Order Placed' | 'Packing' | 'Out for delivery';

/**
 * A status value as it may appear on an order record: current, legacy, or something unexpected.
 * The `string & {}` arm keeps editor suggestions for the known values while accepting any string.
 */
export type OrderStatusValue = FulfillmentStatus | LegacyFulfillmentStatus | (string & {});

/** Payment statuses the backend stores (`Order.paymentStatus`). */
export type PaymentStatus = 'Unpaid' | 'Partially_Paid' | 'Paid' | 'Partially_Refunded' | 'Refunded';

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
  subCategory?: string;
  price?: number;
  image?: ImageSource;
}

/** One line item on an order. */
export interface OrderItem {
  _id?: string;
  /** An id string, or the populated product when the list endpoint populates it. */
  productId?: string | OrderItemProductRef | null;
  variantId?: string | null;
  sellerId?: string | null;
  name?: string;
  category?: string;
  subCategory?: string;
  size?: string | null;
  image?: ImageSource;
  storeName?: string;
  quantity?: number;
  priceAtTimeOfPurchase?: number;
  /** Legacy price field on older records. */
  price?: number;
}

/** An order as returned by the order list / status endpoints (including backward-compat virtuals). */
export interface Order {
  _id: string;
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
  /** Seller list only: subtotal of the seller's own items. */
  vendorSubtotal?: number;

  shippingAddress?: OrderAddress;
  /** Virtual: same as shippingAddress. */
  address?: OrderAddress;

  fulfillmentStatus?: OrderStatusValue;
  /** Virtual: same as fulfillmentStatus. */
  status?: OrderStatusValue;
  paymentStatus?: PaymentStatus;
  /** Virtual: paymentStatus === 'Paid'. */
  payment?: boolean;
  /** Virtual: provider / method of the first linked payment, 'COD' when none. */
  paymentMethod?: string;
  paymentProvider?: string;

  /** Seller list only: false when the order also contains other sellers' items. */
  sellerCanUpdate?: boolean;
  /** Paid after cancellation (or a refund failed): money must go back. */
  requiresRefund?: boolean;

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

/** POST /api/v1/order/status: `data` is the updated order. */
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
