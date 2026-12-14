import type { ApiPagination } from './index';
import type { FulfillmentStatus, OrderAddress, OrderItem, PaymentStatus as OrderPaymentStatus } from './order';

/**
 * Payment ledger status (`Payment.status` on the backend).
 * Initiated: waiting for payment (failed attempts leave it here; the customer can retry). Success: paid.
 * Failed: the order was cancelled or its payment window expired unpaid.
 * Refunded: the whole amount was refunded in the Razorpay dashboard (recorded by the refund webhook).
 * A partial refund leaves the record Success with `amountRefunded` set.
 */
export type PaymentStatus = 'Initiated' | 'Success' | 'Failed' | 'Refunded';

/** 'Razorpay' for every new record; 'Stripe' / 'COD' only on older ones. */
export type PaymentProvider = 'Razorpay' | 'Stripe' | 'COD';

/** Status filter used by the transactions ledger ('ALL' = no filter). */
export type TransactionStatusFilter = 'ALL' | PaymentStatus;

/** Provider filter used by the transactions ledger ('ALL' = no filter). */
export type TransactionProviderFilter = 'ALL' | PaymentProvider;

/** Razorpay's status for one payment attempt. */
export type AttemptStatus = 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';

/** One try the customer made on the Razorpay order, with Razorpay's failure details. */
export interface PaymentAttempt {
  /** 1, 2, 3… in the order the customer made them. */
  attempt?: number | null;
  /** pay_… */
  razorpayPaymentId: string;
  status: AttemptStatus | (string & {});
  /** upi, card, netbanking, wallet, … */
  method?: string | null;
  amountPaise?: number | null;
  errorCode?: string | null;
  errorDescription?: string | null;
  errorReason?: string | null;
  errorSource?: string | null;
  errorStep?: string | null;
  /** When the customer made the attempt (Razorpay's time). */
  createdAt?: string | null;
  /** When the backend recorded it. */
  recordedAt?: string;
}

/** Order fields the ledger populates onto `orderId`. */
export interface TransactionOrderRef {
  _id?: string;
  razorpayOrderId?: string | null;
  orderNumber?: string;
  grandTotal?: number;
  fulfillmentStatus?: FulfillmentStatus | (string & {});
  paymentStatus?: OrderPaymentStatus;
  items?: OrderItem[];
  shippingAddress?: OrderAddress;
  createdAt?: string;
}

/** User fields the ledger populates onto `userId` (the customer's account). */
export interface TransactionUserRef {
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
}

/** A payment ledger record: one per Razorpay order (GET /payment/list, GET /payment/:id). */
export interface Transaction {
  _id: string;
  /** Populated in ledger responses; an id string elsewhere (e.g. on `order.payments`). */
  orderId?: TransactionOrderRef | string | null;
  userId?: TransactionUserRef | string | null;
  /** order_… (missing only on records from before Razorpay-only checkout). */
  razorpayOrderId?: string | null;
  /** pay_… that paid the order; null until paid. */
  razorpayPaymentId?: string | null;
  paymentProvider?: PaymentProvider;
  /** upi, card, netbanking, wallet, … as Razorpay reports it; null until paid. Older records: UPI / Credit_Card / NetBanking / Cash. */
  paymentMethod?: string | null;
  /** Rupees. */
  amount?: number;
  /** The same amount in paise, the value checked against Razorpay (missing on older records). */
  amountPaise?: number;
  currency?: string;
  status?: PaymentStatus;
  /** Every try on the Razorpay order, oldest first. */
  attempts?: PaymentAttempt[];
  failedAttempts?: number;
  /** Which attempt (1-based) paid the order; null while unpaid. */
  succeededOnAttempt?: number | null;
  /** Extra captured payments on an already-paid order: each must be refunded in the Razorpay dashboard. */
  extraPaymentIds?: string[];
  /** Extra payments that have since been fully refunded (moved here from `extraPaymentIds`). */
  refundedExtraPaymentIds?: string[];
  /** Refunded so far on `razorpayPaymentId`, in paise (unset until the first refund). */
  refundedPaise?: number;
  /** The same in rupees (0 when nothing was refunded). */
  amountRefunded?: number;
  /** When the latest refund was recorded. */
  lastRefundedAt?: string | null;
  /** While unpaid: why the latest attempt failed. Once Failed: why the order was cancelled. */
  errorMessage?: string | null;
  lastReconciledAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Ledger summary. Respects the provider filter, ignores status and search. */
export interface TransactionStats {
  totalTransactions?: number;
  totalSuccessAmount?: number;
  successCount?: number;
  failedCount?: number;
  initiatedCount?: number;
}

/** GET /api/v1/payment/list */
export interface TransactionListResponse {
  success: boolean;
  message?: string;
  data?: {
    payments: Transaction[];
    stats: TransactionStats;
    total?: number;
    page?: number;
    pages?: number;
  };
  pagination?: ApiPagination;
}
