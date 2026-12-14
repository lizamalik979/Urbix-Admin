'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, CreditCard, ExternalLink, Fingerprint, ListOrdered, Package, User } from 'lucide-react';
import { Badge, Button, Callout, CopyButton, DetailRow, DetailSection, Drawer } from '../ui';
import type { Transaction } from '../../types/transaction';
import { orderRef } from '../../lib/orderRef';
import { formatDateTime, formatMoney, fullName } from '../../lib/format';
import { FULFILLMENT_LABELS, FULFILLMENT_TONES, fulfillmentOf } from '../../lib/orderRules';
import {
  ATTEMPT_LABELS,
  amountMismatch,
  orderIdOf,
  orderOf,
  refundedAmount,
  sortedAttempts,
  transactionState,
  userOf,
} from '../../lib/transactionRules';
import { fromPaise, paymentMethodLabel, razorpayOrderUrl, razorpayPaymentUrl } from '../../lib/razorpay';

const ATTEMPT_TONES: Record<string, 'success' | 'danger' | 'info' | 'neutral' | 'warning'> = {
  captured: 'success',
  failed: 'danger',
  authorized: 'info',
  refunded: 'neutral',
  created: 'warning',
};

export interface TransactionDetailsDrawerProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
  currency?: string;
}

export default function TransactionDetailsDrawer({ transaction, isOpen, onClose, currency = '₹' }: TransactionDetailsDrawerProps) {
  if (!isOpen || !transaction) return null;

  const txn = transaction;
  const state = transactionState(txn);
  const order = orderOf(txn);
  const orderId = orderIdOf(txn);
  const user = userOf(txn);
  const attempts = sortedAttempts(txn);
  const ship = order?.shippingAddress;
  const extra = txn.extraPaymentIds || [];
  const mismatch = amountMismatch(txn);
  const paymentUrl = razorpayPaymentUrl(txn.razorpayPaymentId);
  const rzpOrderUrl = razorpayOrderUrl(txn.razorpayOrderId);
  const orderLink = orderId ? `/orders?search=${encodeURIComponent(order?.razorpayOrderId || orderId)}&open=1` : null;
  const units = (order?.items || []).reduce((n, i) => n + (Number(i.quantity) || 1), 0);
  const refunded = refundedAmount(txn);

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-2xl"
      title={
        <span className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono break-all">{txn.razorpayPaymentId || txn.razorpayOrderId || txn._id}</span>
          <CopyButton value={txn.razorpayPaymentId || txn.razorpayOrderId || txn._id} label="ID" />
        </span>
      }
      subtitle={
        <span className="flex flex-wrap items-center gap-2 mt-1">
          <span>{txn.razorpayPaymentId ? 'Payment' : 'Checkout'} started {formatDateTime(txn.createdAt)}</span>
          <Badge variant={state.tone} className="text-[13px]" dot>{state.label}</Badge>
        </span>
      }
      footer={
        <>
          {orderLink && (
            <Link href={orderLink} className="mr-auto">
              <Button variant="outline" size="md" icon={<Package className="w-4 h-4" />}>Open order</Button>
            </Link>
          )}
          {(paymentUrl || rzpOrderUrl) && (
            <a href={paymentUrl || rzpOrderUrl || undefined} target="_blank" rel="noreferrer">
              <Button variant="outline" size="md" iconRight={<ExternalLink className="w-4 h-4" />}>Open in Razorpay</Button>
            </a>
          )}
          <Button variant="primary" size="md" onClick={onClose}>Close</Button>
        </>
      }
    >
      <div className="space-y-4 text-[15px] font-body">
        {/* Attention */}
        {extra.length > 0 && (
          <Callout tone="danger" title={`Customer paid ${extra.length + 1} times for one order`}>
            Refund the extra {extra.length === 1 ? 'payment' : 'payments'} in the Razorpay dashboard:{' '}
            {extra.map((id, i) => (
              <React.Fragment key={id}>
                {i > 0 && ', '}
                <a href={razorpayPaymentUrl(id) || '#'} target="_blank" rel="noreferrer" className="font-mono underline">{id}</a>
              </React.Fragment>
            ))}
          </Callout>
        )}
        {mismatch && (
          <Callout tone="danger" title="Amount doesn't match the order">
            This record is for {formatMoney(txn.amount, currency)} but the order total is {formatMoney(order?.grandTotal, currency)}. Check the
            payment in Razorpay before shipping.
          </Callout>
        )}
        {txn.status === 'Initiated' && (txn.failedAttempts || 0) > 0 && (
          <Callout tone="warning" title={`${txn.failedAttempts} failed ${txn.failedAttempts === 1 ? 'attempt' : 'attempts'}, still open`}>
            {txn.errorMessage ? `Latest: ${txn.errorMessage}. ` : ''}The customer can still retry until the order&apos;s payment window closes.
          </Callout>
        )}
        {txn.status === 'Failed' && (
          <Callout tone="info" title="Closed without payment">
            {txn.errorMessage || 'The order was cancelled or its payment window expired.'}
          </Callout>
        )}
        {(txn.status === 'Refunded' || refunded > 0) && (
          <Callout tone="info" title={txn.status === 'Refunded' ? 'Refunded in full' : `Partially refunded ${formatMoney(refunded, currency)}`}>
            {refunded > 0 && <>{formatMoney(refunded, currency)} refunded{txn.lastRefundedAt ? ` (latest ${formatDateTime(txn.lastRefundedAt)})` : ''}. </>}
            Refunds are issued in the Razorpay dashboard and recorded here automatically.
          </Callout>
        )}

        {/* Money */}
        <DetailSection title="Payment" icon={<CreditCard className="w-4 h-4 text-primary" />}>
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-heading text-2xl font-semibold text-ink">{formatMoney(txn.amount, currency)}</p>
            <span className="text-[13px] text-ink-muted">{txn.currency || 'INR'}</span>
          </div>
          <dl>
            <DetailRow label="Method" value={paymentMethodLabel(txn.paymentMethod, '')} empty="Not paid yet" />
            <DetailRow label="Provider" value={txn.paymentProvider || 'Razorpay'} />
            {refunded > 0 && <DetailRow label="Refunded" value={formatMoney(refunded, currency)} />}
            <DetailRow
              label="Charged amount"
              value={typeof txn.amountPaise === 'number' ? `${txn.amountPaise.toLocaleString('en-IN')} paise` : null}
              empty="Not recorded (older record)"
            />
            <DetailRow
              label="Result"
              value={
                txn.succeededOnAttempt
                  ? `Paid on attempt ${txn.succeededOnAttempt} of ${attempts.length || txn.succeededOnAttempt}`
                  : attempts.length
                    ? `${attempts.length} ${attempts.length === 1 ? 'attempt' : 'attempts'}, none paid`
                    : 'No attempt yet'
              }
            />
          </dl>
        </DetailSection>

        {/* Identifiers */}
        <DetailSection title="Identifiers" icon={<Fingerprint className="w-4 h-4 text-primary" />}>
          <dl>
            <DetailRow
              label="Razorpay order"
              mono
              value={txn.razorpayOrderId && (rzpOrderUrl ? (
                <a href={rzpOrderUrl} target="_blank" rel="noreferrer" className="hover:text-primary inline-flex items-center gap-1">
                  {txn.razorpayOrderId} <ExternalLink className="w-3 h-3" />
                </a>
              ) : txn.razorpayOrderId)}
              copy={txn.razorpayOrderId}
              copyLabel="Razorpay order ID"
              empty="None (older record)"
            />
            <DetailRow
              label="Razorpay payment"
              mono
              value={txn.razorpayPaymentId && (
                <a href={paymentUrl || '#'} target="_blank" rel="noreferrer" className="hover:text-primary inline-flex items-center gap-1">
                  {txn.razorpayPaymentId} <ExternalLink className="w-3 h-3" />
                </a>
              )}
              copy={txn.razorpayPaymentId}
              copyLabel="Payment ID"
              empty="Not paid yet"
            />
            <DetailRow label="Ledger record" mono value={txn._id} copy={txn._id} copyLabel="Record ID" />
            <DetailRow label="Order record" mono value={orderId} copy={orderId} copyLabel="Order ID" empty="Order deleted" />
          </dl>
        </DetailSection>

        {/* Customer + order */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DetailSection title="Customer" icon={<User className="w-4 h-4 text-primary" />}>
            <div className="text-[15px] space-y-1">
              <p className="font-heading font-semibold text-ink text-base break-words">{user?.name || fullName(ship) || 'Customer'}</p>
              {(user?.email || ship?.email) && (
                <p className="flex items-center gap-1 text-ink-secondary break-all">
                  {user?.email || ship?.email}
                  <CopyButton value={user?.email || ship?.email} label="Email" />
                </p>
              )}
              {user?.phone && <p className="text-ink-secondary">{user.phone}</p>}
              {ship && fullName(ship) && user?.name && fullName(ship) !== user.name && (
                <p className="text-[13px] text-ink-muted pt-1">Ships to {fullName(ship)}{ship.city ? `, ${ship.city}` : ''}</p>
              )}
              {!user && <p className="text-sm text-ink-muted">Account not found (deleted).</p>}
            </div>
          </DetailSection>

          <DetailSection title="Order" icon={<Package className="w-4 h-4 text-primary" />}>
            {order ? (
              <div className="text-[15px] space-y-1.5">
                <p className="font-mono text-[13px] font-semibold text-ink break-all">{orderRef(order)}</p>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={FULFILLMENT_TONES[fulfillmentOf(order)]} className="text-[13px]" dot>{FULFILLMENT_LABELS[fulfillmentOf(order)]}</Badge>
                  <Badge variant={order.paymentStatus === 'Paid' ? 'success' : 'neutral'} className="text-[13px]">{order.paymentStatus || 'Unpaid'}</Badge>
                </div>
                <p className="text-ink-secondary">
                  {formatMoney(order.grandTotal, currency)} · {units} {units === 1 ? 'unit' : 'units'}
                </p>
                <p className="text-[13px] text-ink-muted truncate" title={(order.items || []).map((i) => i.name).join(', ')}>
                  {(order.items || []).map((i) => i.name).filter(Boolean).join(', ')}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">The order linked to this payment no longer exists.</p>
            )}
          </DetailSection>
        </div>

        {/* Attempts */}
        <DetailSection title={`Attempts · ${attempts.length}`} icon={<ListOrdered className="w-4 h-4 text-primary" />}>
          {attempts.length === 0 ? (
            <p className="text-sm text-ink-muted">
              {txn.status === 'Initiated'
                ? 'The customer opened checkout but no payment attempt has reached Razorpay yet.'
                : 'No attempts recorded (older record).'}
            </p>
          ) : (
            <ol className="space-y-2.5">
              {attempts.map((a, i) => {
                const failed = a.status === 'failed';
                const amount = fromPaise(a.amountPaise);
                return (
                  <li key={a.razorpayPaymentId} className="rounded-lg border border-border bg-canvas p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-heading text-sm font-semibold text-ink">#{a.attempt ?? i + 1}</span>
                        <Badge variant={ATTEMPT_TONES[a.status] || 'neutral'} className="text-[13px]">{ATTEMPT_LABELS[a.status] || a.status}</Badge>
                        <span className="text-[13px] text-ink-muted">{paymentMethodLabel(a.method, '')}</span>
                      </div>
                      <span className="text-[13px] text-ink-muted">{formatDateTime(a.createdAt || a.recordedAt)}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span className="flex items-center gap-1 min-w-0">
                        <a href={razorpayPaymentUrl(a.razorpayPaymentId) || '#'} target="_blank" rel="noreferrer" className="font-mono text-ink-secondary hover:text-primary break-all">
                          {a.razorpayPaymentId}
                        </a>
                        <CopyButton value={a.razorpayPaymentId} label="Payment ID" />
                      </span>
                      {amount !== null && <span className="font-heading font-semibold text-ink">{formatMoney(amount, currency)}</span>}
                    </div>
                    {failed && (
                      <div className="text-[13px] text-status-danger dark:text-status-danger-soft space-y-0.5">
                        <p className="font-medium">{a.errorDescription || 'Payment failed'}</p>
                        <p className="text-ink-muted">
                          {[
                            a.errorReason && `reason: ${a.errorReason}`,
                            a.errorSource && `source: ${a.errorSource}`,
                            a.errorStep && `step: ${a.errorStep}`,
                            a.errorCode && `code: ${a.errorCode}`,
                          ].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </DetailSection>

        {/* Record */}
        <DetailSection title="Record" icon={<Clock className="w-4 h-4 text-primary" />}>
          <dl>
            <DetailRow label="Created" value={formatDateTime(txn.createdAt)} />
            <DetailRow label="Last change" value={formatDateTime(txn.updatedAt)} />
            <DetailRow label="Last checked with Razorpay" value={txn.lastReconciledAt ? formatDateTime(txn.lastReconciledAt) : null} empty="Not yet" />
          </dl>
        </DetailSection>
      </div>
    </Drawer>
  );
}
