/** Razorpay-specific display helpers. Refunds are issued from the Razorpay dashboard, not this panel. */

const METHOD_LABELS: Record<string, string> = {
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Net banking',
  wallet: 'Wallet',
  emi: 'EMI',
  cardless_emi: 'Cardless EMI',
  paylater: 'Pay later',
  bank_transfer: 'Bank transfer',
  // Older records
  credit_card: 'Card',
  cash: 'Cash on delivery',
  cod: 'Cash on delivery',
};

/** "upi" → "UPI", "Credit_Card" → "Card". Returns `fallback` for an empty method (not paid yet). */
export const paymentMethodLabel = (method: string | null | undefined, fallback = '—'): string => {
  if (!method) return fallback;
  const key = method.toLowerCase();
  return METHOD_LABELS[key] || method.replace(/_/g, ' ');
};

const DASHBOARD = 'https://dashboard.razorpay.com/app';

/** Link to a payment (pay_…) in the Razorpay dashboard, where refunds are made. */
export const razorpayPaymentUrl = (paymentId: string | null | undefined): string | null =>
  paymentId && paymentId.startsWith('pay_') ? `${DASHBOARD}/payments/${paymentId}` : null;

/** Link to an order (order_…) in the Razorpay dashboard. */
export const razorpayOrderUrl = (orderId: string | null | undefined): string | null =>
  orderId && orderId.startsWith('order_') ? `${DASHBOARD}/orders/${orderId}` : null;

/** Rupees from integer paise. */
export const fromPaise = (paise: number | null | undefined): number | null =>
  typeof paise === 'number' ? paise / 100 : null;
