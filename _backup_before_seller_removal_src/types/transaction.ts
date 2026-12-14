import type { ApiPagination } from './index';

/** Payment ledger status as stored by the backend. */
export type PaymentStatus = 'Initiated' | 'Success' | 'Failed' | 'Refunded' | 'Partially_Refunded';

/** Gateways the backend records payments for. */
export type PaymentProvider = 'Razorpay' | 'Stripe' | 'COD';

/** Status filter used by the transactions ledger ('ALL' = no filter). */
export type TransactionStatusFilter = 'ALL' | PaymentStatus;

/** Provider filter used by the transactions ledger ('ALL' = no filter). */
export type TransactionProviderFilter = 'ALL' | PaymentProvider;

/** Shipping address subset populated on a payment's order. */
export interface TransactionShippingAddress {
  firstName?: string;
  lastName?: string;
  email?: string;
  city?: string;
  country?: string;
}

/** Order fields populated on a payment (`orderId`). */
export interface TransactionOrderRef {
  _id?: string;
  orderNumber?: string;
  fulfillmentStatus?: string;
  shippingAddress?: TransactionShippingAddress;
}

/** User fields populated on a payment (`userId`). */
export interface TransactionUserRef {
  _id?: string;
  name?: string;
  email?: string;
}

/** One refund entry recorded against a payment. */
export interface TransactionRefund {
  ref?: string;
  gatewayRefundId?: string;
  amount?: number;
  status?: string;
  reason?: string;
  /** 'gateway' when the refund was reported by a gateway webhook. */
  source?: string;
  refundedBy?: string;
  createdAt?: string;
}

/** Raw gateway payload; free-form apart from the refund fields the UI reads. */
export interface GatewayResponse {
  refundAmount?: number;
  refundReason?: string;
  [key: string]: unknown;
}

/** A payment / transaction ledger entry. */
export interface Transaction {
  _id: string;
  transactionId?: string;
  orderId?: TransactionOrderRef | null;
  userId?: TransactionUserRef | null;
  amount?: number;
  amountRefunded?: number;
  currency?: string;
  paymentProvider?: PaymentProvider;
  paymentMethod?: string;
  status?: PaymentStatus;
  errorMessage?: string;
  gatewayResponse?: GatewayResponse | null;
  refunds?: TransactionRefund[];
  createdAt?: string;
  updatedAt?: string;
}

/** Whole-ledger summary stats returned alongside the payment list. */
export interface TransactionStats {
  totalTransactions?: number;
  successCount?: number;
  failedCount?: number;
  totalSuccessAmount?: number;
  refundedAmount?: number;
  refundedCount?: number;
}

/** GET /api/v1/payment/list */
export interface TransactionListResponse {
  success: boolean;
  message?: string;
  data?: {
    payments: Transaction[];
    stats: TransactionStats;
  };
  pagination?: ApiPagination;
}

/** `data` of POST /api/v1/payment/refund */
export interface RefundResult {
  payment: Transaction;
}

/** POST /api/v1/payment/refund */
export interface RefundResponse {
  success: boolean;
  message?: string;
  data: RefundResult;
}
