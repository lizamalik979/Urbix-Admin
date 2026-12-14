/** Display rules for payment ledger records (forever-backend models/payment.model.ts). */
import { formatMoney } from './format';
import type { StateBadge } from './orderRules';
import type { PaymentAttempt, Transaction, TransactionOrderRef, TransactionUserRef } from '../types/transaction';

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  Initiated: 'Awaiting payment',
  Success: 'Paid',
  Failed: 'Failed',
  Refunded: 'Refunded',
};

/** Rupees refunded so far on the record's payment (0 when nothing was refunded). */
export const refundedAmount = (txn: Transaction): number => Number(txn.amountRefunded) || 0;

/** How a ledger record's status should read to an admin. */
export const transactionState = (txn: Transaction): StateBadge => {
  const failed = txn.failedAttempts || 0;
  switch (txn.status) {
    case 'Success': {
      const refunded = refundedAmount(txn);
      return {
        label: 'Paid',
        tone: 'success',
        hint: refunded > 0
          ? `Partially refunded ${formatMoney(refunded)}`
          : txn.succeededOnAttempt && txn.succeededOnAttempt > 1 ? `Paid on attempt ${txn.succeededOnAttempt}` : undefined,
      };
    }
    case 'Failed':
      return { label: 'Failed', tone: 'danger', hint: txn.errorMessage || undefined };
    case 'Refunded':
      return { label: 'Refunded', tone: 'neutral', hint: 'Refunded in full in the Razorpay dashboard' };
    case 'Initiated':
    default:
      return {
        label: 'Awaiting payment',
        tone: 'warning',
        hint: failed > 0 ? `${failed} failed ${failed === 1 ? 'attempt' : 'attempts'}${txn.errorMessage ? `: ${txn.errorMessage}` : ''}` : undefined,
      };
  }
};

export const ATTEMPT_LABELS: Record<string, string> = {
  created: 'Started',
  authorized: 'Authorized',
  captured: 'Captured',
  failed: 'Failed',
  refunded: 'Refunded',
};

/** Attempts in the order the customer made them. */
export const sortedAttempts = (txn: Transaction): PaymentAttempt[] =>
  [...(txn.attempts || [])].sort((a, b) => {
    if (a.attempt != null && b.attempt != null) return a.attempt - b.attempt;
    return new Date(a.createdAt || a.recordedAt || 0).getTime() - new Date(b.createdAt || b.recordedAt || 0).getTime();
  });

/** The populated order on a ledger record, or null when it is only an id / missing. */
export const orderOf = (txn: Transaction): TransactionOrderRef | null =>
  txn.orderId && typeof txn.orderId === 'object' ? txn.orderId : null;

/** The order's id whether or not it was populated. */
export const orderIdOf = (txn: Transaction): string | null =>
  typeof txn.orderId === 'string' ? txn.orderId : txn.orderId?._id || null;

/** The populated customer account on a ledger record, or null. */
export const userOf = (txn: Transaction): TransactionUserRef | null =>
  txn.userId && typeof txn.userId === 'object' ? txn.userId : null;

/** The ledger amount disagrees with the order total (should never happen; worth flagging). */
export const amountMismatch = (txn: Transaction): boolean => {
  const order = orderOf(txn);
  if (!order || typeof order.grandTotal !== 'number' || typeof txn.amount !== 'number') return false;
  return Math.round(order.grandTotal * 100) !== Math.round(txn.amount * 100);
};
