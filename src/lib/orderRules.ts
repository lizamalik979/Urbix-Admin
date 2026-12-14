/**
 * Order rules, mirroring forever-backend (controllers/order.controller.ts: updateStatus, deleteOrder).
 * Keep these in step with the backend: the panel only offers actions the API will accept.
 */
import type { BadgeVariant } from '../components/ui/Badge';
import type { FulfillmentStatus, Order, OrderStatusValue } from '../types/order';
import type { Transaction } from '../types/transaction';
import { formatMoney, formatRelative } from './format';

/** Every stored fulfillment status, in order (Pending = awaiting payment, before the order is placed). */
export const FULFILLMENT_STATUSES: FulfillmentStatus[] = ['Pending', 'Placed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

/** How each status is shown: exactly the name the backend stores, so the panel and the API agree. */
export const FULFILLMENT_LABELS: Record<FulfillmentStatus, string> = {
  Pending: 'Pending',
  Placed: 'Placed',
  Processing: 'Processing',
  Shipped: 'Shipped',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

export const FULFILLMENT_TONES: Record<FulfillmentStatus, BadgeVariant> = {
  Pending: 'neutral',
  Placed: 'primary',
  Processing: 'warning',
  Shipped: 'info',
  Delivered: 'success',
  Cancelled: 'danger',
};

// Allowed fulfillment moves (ORDER_TRANSITIONS on the backend), listed in stage order. While an order is
// Placed, Processing or Shipped it can be set to any of those stages (forward, or back to correct a mistake)
// or to Delivered, or cancelled. Delivered and Cancelled are final. Pending → Placed normally happens when
// the payment is captured; an admin can make it only for an older cash-on-delivery order.
const TRANSITIONS: Record<FulfillmentStatus, FulfillmentStatus[]> = {
  Pending: ['Placed', 'Cancelled'],
  Placed: ['Processing', 'Shipped', 'Delivered', 'Cancelled'],
  Processing: ['Placed', 'Shipped', 'Delivered', 'Cancelled'],
  Shipped: ['Placed', 'Processing', 'Delivered', 'Cancelled'],
  Delivered: [],
  Cancelled: [],
};

/** The order's fulfillment status (an unexpected value reads as Pending). */
export const fulfillmentOf = (order: Pick<Order, 'fulfillmentStatus' | 'status'> | null | undefined): FulfillmentStatus => {
  const raw: OrderStatusValue = order?.fulfillmentStatus || order?.status || 'Pending';
  return (FULFILLMENT_STATUSES as string[]).includes(raw) ? (raw as FulfillmentStatus) : 'Pending';
};

export const isPaidOrder = (order: Order): boolean => order.paymentStatus === 'Paid';

/** The order's newest payment record, as the backend picks it (`sort({ createdAt: -1 })`). */
export const latestPayment = (order: Order): Transaction | null => {
  const payments = Array.isArray(order.payments) ? order.payments : [];
  if (payments.length === 0) return null;
  return [...payments].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
  )[0];
};

/** Only orders from before Razorpay-only checkout can be cash on delivery. */
export const isCodOrder = (order: Order): boolean => {
  const payment = latestPayment(order);
  return payment ? payment.paymentProvider === 'COD' : order.paymentProvider === 'COD';
};

/**
 * Whether the order's total counts as revenue collected: paid orders, plus delivered cash-on-delivery
 * orders (the rule behind the orders page's "Revenue collected"). Cancelled and fully refunded orders never count.
 */
export const countsAsRevenue = (order: Order): boolean => {
  const status = fulfillmentOf(order);
  if (status === 'Cancelled' || order.paymentStatus === 'Refunded') return false;
  return isPaidOrder(order) || (isCodOrder(order) && status === 'Delivered');
};

/** Fulfillment statuses the backend will accept as the next status for this order. */
export const allowedNextStatuses = (order: Order): FulfillmentStatus[] => {
  const current = fulfillmentOf(order);
  const canMoveForward = isCodOrder(order) || isPaidOrder(order);
  return TRANSITIONS[current].filter((next) =>
    next === 'Cancelled' ? !isPaidOrder(order) : canMoveForward,
  );
};

/** Why the status picker is limited, or null when every normal move is open. */
export const statusHint = (order: Order): string | null => {
  const current = fulfillmentOf(order);
  if (TRANSITIONS[current].length === 0) return `${FULFILLMENT_LABELS[current]} is final: the status can't change.`;
  if (isPaidOrder(order)) {
    return "Paid orders can't be cancelled here. To cancel, refund the payment in the Razorpay dashboard first.";
  }
  if (!isCodOrder(order)) {
    return order.paymentStatus === 'Refunded'
      ? 'Refunded in full: the order can only be cancelled.'
      : 'Not paid yet: the order can only be cancelled until the customer pays.';
  }
  return null;
};

/** The unpaid order's payment window: open while its stock reservation hasn't expired. */
export const paymentWindow = (order: Order, now = Date.now()): { open: boolean; expiresAt: string | null } => {
  const expiresAt = order.reservationExpiresAt || null;
  const open =
    order.paymentStatus === 'Unpaid' &&
    fulfillmentOf(order) === 'Pending' &&
    !!expiresAt &&
    new Date(expiresAt).getTime() > now;
  return { open, expiresAt };
};

export interface StateBadge {
  label: string;
  tone: BadgeVariant;
  /** One line of context, e.g. when the payment window closes. */
  hint?: string;
}

/** How the order's payment should read to an admin. */
export const orderPaymentState = (order: Order, now = Date.now()): StateBadge => {
  switch (order.paymentStatus) {
    case 'Paid': {
      const refunded = Number(latestPayment(order)?.amountRefunded) || 0;
      return { label: 'Paid', tone: 'success', hint: refunded > 0 ? `Partially refunded ${formatMoney(refunded)}` : undefined };
    }
    case 'Refunded':
      return { label: 'Refunded', tone: 'neutral', hint: 'Refunded in full in the Razorpay dashboard' };
    default: {
      if (fulfillmentOf(order) === 'Cancelled') return { label: 'Unpaid', tone: 'neutral', hint: 'Cancelled before payment' };
      if (isCodOrder(order)) return { label: 'Due on delivery', tone: 'warning', hint: 'Cash on delivery' };
      const window = paymentWindow(order, now);
      if (window.open) {
        return { label: 'Awaiting payment', tone: 'warning', hint: `Window closes ${formatRelative(window.expiresAt)}` };
      }
      if (window.expiresAt) {
        return { label: 'Not paid', tone: 'neutral', hint: 'Payment window closed; the order will be cancelled automatically' };
      }
      return { label: 'Not paid', tone: 'neutral' };
    }
  }
};

const MONEY_MOVED = ['Success', 'Refunded'];

/** Why the backend would refuse to delete this order, or null when deleting is allowed. */
export const deleteBlockReason = (order: Order, now = Date.now()): string | null => {
  if (isPaidOrder(order)) return "Paid orders can't be deleted.";
  const payments = Array.isArray(order.payments) ? order.payments : [];
  if (order.paymentStatus === 'Refunded' || payments.some((p) => MONEY_MOVED.includes(p.status ?? ''))) {
    return 'Money moved on this order, so it is kept with its payment record.';
  }
  if (paymentWindow(order, now).open && payments.some((p) => p.status === 'Initiated')) {
    return "The customer's payment may still arrive. Cancel the order first, or wait for the payment window to close.";
  }
  return null;
};

/** Number of units across the order's lines. */
export const unitCount = (order: Pick<Order, 'items'>): number =>
  (order.items || []).reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
