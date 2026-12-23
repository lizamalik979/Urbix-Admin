'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  CreditCard,
  ExternalLink,
  Mail,
  MapPin,
  Package,
  Phone,
  ReceiptText,
  Trash2,
  Truck,
  User,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { Badge, Button, Callout, CopyButton, DetailRow, DetailSection, Drawer } from '../ui';
import type { ApiError } from '../../types';
import type { FulfillmentStatus, ImageSource, Order, OrderItem, OrderStatusValue } from '../../types/order';
import { orderRef } from '../../lib/orderRef';
import { formatDateTime, formatMoney, formatRelative, fullName } from '../../lib/format';
import {
  FULFILLMENT_LABELS,
  FULFILLMENT_STATUSES,
  FULFILLMENT_TONES,
  allowedNextStatuses,
  deleteBlockReason,
  fulfillmentOf,
  latestPayment,
  orderPaymentState,
  paymentWindow,
  statusHint,
  unitCount,
} from '../../lib/orderRules';
import { sortedAttempts, transactionState } from '../../lib/transactionRules';
import { paymentMethodLabel, razorpayOrderUrl, razorpayPaymentUrl } from '../../lib/razorpay';

const getImageSrc = (img: ImageSource | undefined): string | null => {
  if (!img) return null;
  if (Array.isArray(img)) return getImageSrc(img[0]);
  if (typeof img === 'object') return img.src || null;
  return img;
};

/** The product id of a line, whether or not `productId` was populated. Null when the product was deleted. */
const productIdOf = (item: OrderItem): string | null => {
  if (!item.productId) return null;
  return typeof item.productId === 'string' ? item.productId : item.productId._id || null;
};

export interface OrderDetailsDrawerProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  currency?: string;
  /**
   * Persists the new status (`reason` is sent when cancelling). Resolve to `undefined` to have the drawer
   * show its own success toast; resolve to a boolean when the parent already toasted (false = rejected).
   * Throw on failure.
   */
  onUpdateStatus: (orderId: string, status: OrderStatusValue, reason?: string) => Promise<boolean | void>;
  /** When given, the footer offers Delete for orders the backend allows deleting. */
  onDelete?: (order: Order) => void;
}

export default function OrderDetailsDrawer({
  order,
  isOpen,
  onClose,
  currency = '₹',
  onUpdateStatus,
  onDelete,
}: OrderDetailsDrawerProps) {
  const [updating, setUpdating] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<FulfillmentStatus>('Pending');
  const [cancelReason, setCancelReason] = useState('');

  // Re-sync the picker when a different order (or a new status) is shown
  useEffect(() => {
    setSelectedStatus(fulfillmentOf(order));
    setCancelReason('');
  }, [order?._id, order?.fulfillmentStatus, order?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen || !order) return null;

  const ref = orderRef(order);
  const current = fulfillmentOf(order);
  const nextStatuses = allowedNextStatuses(order);
  const hint = statusHint(order);
  const payState = orderPaymentState(order);
  const payWindow = paymentWindow(order);
  const payment = latestPayment(order);
  const paymentBadge = payment ? transactionState(payment) : null;
  const attempts = payment ? sortedAttempts(payment) : [];
  const failedAttempts = payment?.failedAttempts || 0;
  const paidAttempt = attempts.find((a) => a.status === 'captured');
  const address = order.shippingAddress || order.address || {};
  const customerName = fullName(address) || 'Customer';
  const items = order.items || [];
  const grandTotal = order.grandTotal ?? order.amount ?? 0;
  const deleteBlock = deleteBlockReason(order);
  const ledgerSearch = order.razorpayOrderId || order._id;
  const addressText = [
    customerName,
    address.street,
    [address.city, address.state].filter(Boolean).join(', ') + (address.zipcode ? ` ${address.zipcode}` : ''),
    address.country,
    address.phone ? `Phone: ${address.phone}` : '',
  ]
    .filter((line) => line && line.trim())
    .join('\n');

  const handleSaveStatus = async () => {
    try {
      setUpdating(true);
      // The backend requires a reason to cancel (the button stays disabled without one)
      const reason = selectedStatus === 'Cancelled' ? cancelReason.trim() : undefined;
      // The parent shows its own success / error toast and returns false when the update was rejected
      const result = await onUpdateStatus(order._id, selectedStatus, reason);
      if (result === undefined) toast.success(`Order status updated to ${FULFILLMENT_LABELS[selectedStatus]}`);
    } catch (err) {
      const error = err as ApiError;
      toast.error(error?.response?.data?.message || 'Failed to update order status');
    } finally {
      setUpdating(false);
    }
  };

  const refunded = Number(payment?.amountRefunded) || 0;
  const timeline: { label: string; at?: string | null; note?: string }[] = [
    { label: 'Order created', at: order.createdAt },
    ...(order.paymentStatus === 'Paid' || order.paymentStatus === 'Refunded'
      ? [{
          label: 'Payment captured',
          at: paidAttempt?.createdAt || (payment?.status === 'Success' ? payment.updatedAt : null),
          note: payment?.succeededOnAttempt && payment.succeededOnAttempt > 1 ? `on attempt ${payment.succeededOnAttempt}` : undefined,
        }]
      : payWindow.expiresAt && current === 'Pending'
        ? [{ label: payWindow.open ? 'Payment window closes' : 'Payment window closed', at: payWindow.expiresAt }]
        : []),
    ...(refunded > 0 && payment?.lastRefundedAt
      ? [{ label: order.paymentStatus === 'Refunded' ? 'Refunded' : 'Partially refunded', at: payment.lastRefundedAt, note: formatMoney(refunded, currency) }]
      : []),
    ...(order.deliveredAt ? [{ label: 'Delivered', at: order.deliveredAt }] : []),
    ...(order.cancelledAt
      ? [{ label: 'Cancelled', at: order.cancelledAt, note: order.cancelledBy === 'system' ? 'automatically' : order.cancelledBy === 'admin' ? 'by an admin' : undefined }]
      : []),
    { label: 'Last updated', at: order.updatedAt },
  ];

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-2xl"
      title={
        <span className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono break-all">{ref}</span>
          <CopyButton value={ref} label="Order reference" />
        </span>
      }
      subtitle={
        <span className="flex flex-wrap items-center gap-2 mt-1">
          <span>Placed {formatDateTime(order.createdAt)}</span>
          <Badge variant={FULFILLMENT_TONES[current]} className="text-[13px]" dot>{FULFILLMENT_LABELS[current]}</Badge>
          <Badge variant={payState.tone} className="text-[13px]">{payState.label}</Badge>
        </span>
      }
      footer={
        <>
          {onDelete && (
            <Button
              variant="danger"
              size="md"
              className="mr-auto"
              icon={<Trash2 className="w-4 h-4" />}
              disabled={Boolean(deleteBlock)}
              title={deleteBlock || 'Delete this order and its payment record'}
              onClick={() => onDelete(order)}
            >
              Delete
            </Button>
          )}
          <Link href={`/transactions?search=${encodeURIComponent(ledgerSearch)}`}>
            <Button variant="outline" size="md" icon={<ReceiptText className="w-4 h-4" />}>
              Payment ledger
            </Button>
          </Link>
          <Button variant="primary" size="md" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-[15px] font-body">
        {/* Things that need the admin's attention */}
        {order.requiresRefund && (
          <Callout
            tone="danger"
            title="Refund required"
            action={razorpayPaymentUrl(payment?.razorpayPaymentId) && (
              <a href={razorpayPaymentUrl(payment?.razorpayPaymentId) || undefined} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-semibold underline">
                Open payment in Razorpay <ExternalLink className="w-3 h-3" />
              </a>
            )}
          >
            The customer paid after this order was cancelled. Refund the payment from the Razorpay dashboard.
          </Callout>
        )}
        {payment?.extraPaymentIds && payment.extraPaymentIds.length > 0 && (
          <Callout tone="danger" title={`Customer paid ${payment.extraPaymentIds.length + 1} times`}>
            Refund the extra {payment.extraPaymentIds.length === 1 ? 'payment' : 'payments'} in the Razorpay dashboard:{' '}
            {payment.extraPaymentIds.map((id, i) => (
              <React.Fragment key={id}>
                {i > 0 && ', '}
                <a href={razorpayPaymentUrl(id) || '#'} target="_blank" rel="noreferrer" className="font-mono underline">{id}</a>
              </React.Fragment>
            ))}
          </Callout>
        )}
        {payWindow.open && (
          <Callout tone="warning" title="Waiting for the customer to pay">
            Stock is held until {formatDateTime(payWindow.expiresAt)} ({formatRelative(payWindow.expiresAt)}). If it isn&apos;t paid by then the order is
            cancelled and the stock released automatically.
            {failedAttempts > 0 && ` ${failedAttempts} ${failedAttempts === 1 ? 'attempt has' : 'attempts have'} failed so far.`}
          </Callout>
        )}
        {current === 'Cancelled' && (
          <Callout tone="info" title={`Cancelled ${order.cancelledBy === 'system' ? 'automatically' : order.cancelledBy === 'admin' ? 'by an admin' : ''}`.trim()}>
            {order.cancellationReason || 'No reason recorded.'}
            {order.cancelledAt && <> · {formatDateTime(order.cancelledAt)}</>}
          </Callout>
        )}

        {/* Order status: picking a status changes nothing until Save changes is clicked */}
        <DetailSection title="Order status" icon={<Truck className="w-4 h-4 text-primary" />}>
          {nextStatuses.length > 0 ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value as FulfillmentStatus)}
                  className="form-input h-11 flex-1 min-w-0 cursor-pointer"
                  aria-label="Order status"
                >
                  {FULFILLMENT_STATUSES.filter((s) => s === current || nextStatuses.includes(s)).map((s) => (
                    <option key={s} value={s}>{FULFILLMENT_LABELS[s]}{s === current ? ' (current)' : ''}</option>
                  ))}
                </select>
                <Button
                  variant={selectedStatus === 'Cancelled' ? 'danger' : 'primary'}
                  size="md"
                  onClick={handleSaveStatus}
                  loading={updating}
                  disabled={updating || selectedStatus === current || (selectedStatus === 'Cancelled' && !cancelReason.trim())}
                >
                  Save changes
                </Button>
              </div>
              {selectedStatus === 'Cancelled' && (
                <div className="space-y-1">
                  <input
                    type="text"
                    value={cancelReason}
                    maxLength={200}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason (required, kept on the order)"
                    className="form-input h-11"
                    aria-label="Cancellation reason"
                    required
                  />
                  <p className="text-sm text-ink-muted">Cancelling releases the reserved stock and closes the payment. It can&apos;t be undone.</p>
                </div>
              )}
              {hint && <p className="text-sm text-ink-muted">{hint}</p>}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">{hint || 'The status can’t change.'}</p>
          )}
        </DetailSection>

        {/* Customer, exactly as entered at checkout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DetailSection title="Customer" icon={<User className="w-4 h-4 text-primary" />}>
            <div className="space-y-1.5 text-[15px]">
              <p className="font-heading font-semibold text-ink text-base break-words">{customerName}</p>
              {address.email ? (
                <p className="flex items-center gap-1.5 text-ink-secondary min-w-0">
                  <Mail className="w-4 h-4 text-ink-faint shrink-0" />
                  <a href={`mailto:${address.email}`} className="break-all hover:text-primary">{address.email}</a>
                  <CopyButton value={address.email} label="Email" />
                </p>
              ) : (
                <p className="text-ink-faint text-[13px]">No email given</p>
              )}
              {address.phone && (
                <p className="flex items-center gap-1.5 text-ink-secondary">
                  <Phone className="w-4 h-4 text-ink-faint shrink-0" />
                  <a href={`tel:${address.phone}`} className="hover:text-primary">{address.phone}</a>
                  <CopyButton value={address.phone} label="Phone" />
                </p>
              )}
              {order.userId && (
                <p className="flex items-center gap-1 text-[13px] text-ink-muted pt-1">
                  Account <span className="font-mono">{order.userId}</span>
                  <CopyButton value={order.userId} label="Account ID" />
                </p>
              )}
            </div>
          </DetailSection>

          <DetailSection
            title="Ship to"
            icon={<MapPin className="w-4 h-4 text-primary" />}
            action={<CopyButton value={addressText} label="Address" />}
          >
            <address className="not-italic text-[15px] text-ink-secondary leading-relaxed break-words">
              {address.street && <span className="block text-ink">{address.street}</span>}
              <span className="block">
                {[address.city, address.state].filter(Boolean).join(', ')}
                {address.zipcode && ` ${address.zipcode}`}
              </span>
              {address.country && <span className="block">{address.country}</span>}
            </address>
          </DetailSection>
        </div>

        {order.notes && (
          <Callout tone="info" title="Note from the customer">
            <span className="whitespace-pre-line break-words">{order.notes}</span>
          </Callout>
        )}

        {/* Items as priced at checkout */}
        <DetailSection
          title={`Items · ${unitCount(order)} ${unitCount(order) === 1 ? 'unit' : 'units'}`}
          icon={<Package className="w-4 h-4 text-primary" />}
        >
          <ul className="divide-y divide-border">
            {items.map((item, idx) => {
              const img = getImageSrc(item.image);
              const unit = item.priceAtTimeOfPurchase ?? item.price ?? 0;
              const qty = item.quantity || 1;
              const productId = productIdOf(item);
              const name = item.name || (typeof item.productId === 'object' ? item.productId?.name : undefined) || 'Product';
              return (
                <li key={item._id || idx} className="py-2.5 flex items-center gap-3">
                  <div className="w-14 h-14 bg-canvas rounded-lg border border-border overflow-hidden shrink-0 flex items-center justify-center">
                    {img ? <img src={img} alt="" className="w-full h-full object-cover" /> : <Package className="w-5 h-5 text-ink-faint" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    {productId ? (
                      <Link href={`/product-dashboard/${productId}/marketing`} className="text-sm font-heading font-semibold text-ink hover:text-primary truncate block">
                        {name}
                      </Link>
                    ) : (
                      <p className="text-[15px] font-heading font-semibold text-ink truncate" title="This product has been removed from the catalog">
                        {name} <span className="text-[13px] font-body font-normal text-ink-faint">(removed)</span>
                      </p>
                    )}
                    <p className="text-[13px] text-ink-muted">
                      {[item.category, item.size && `Option: ${item.size}`].filter(Boolean).join(' · ')}
                    </p>
                    <p className="text-[13px] text-ink-muted">
                      {qty} × {formatMoney(unit, currency)}
                    </p>
                  </div>
                  <p className="text-[15px] font-heading font-semibold text-ink shrink-0">{formatMoney(unit * qty, currency)}</p>
                </li>
              );
            })}
          </ul>

          <dl className="border-t border-border pt-2">
            <DetailRow label="Subtotal" value={formatMoney(order.subTotal ?? grandTotal, currency)} />
            <DetailRow label="Delivery" value={order.shippingCost ? formatMoney(order.shippingCost, currency) : 'Free'} />
            {!!order.discountAmount && (
              <DetailRow label={`Discount${order.coupon ? ` (${order.coupon})` : ''}`} value={`− ${formatMoney(order.discountAmount, currency)}`} />
            )}
            {!!order.taxAmount && <DetailRow label="Tax" value={formatMoney(order.taxAmount, currency)} />}
            <div className="flex justify-between gap-3 border-t border-border pt-2.5 mt-1 font-heading text-base font-semibold text-ink">
              <span>Total</span>
              <span>{formatMoney(grandTotal, currency)}</span>
            </div>
          </dl>
        </DetailSection>

        {/* Payment record */}
        <DetailSection
          title="Payment"
          icon={<CreditCard className="w-4 h-4 text-primary" />}
          action={paymentBadge && <Badge variant={paymentBadge.tone} className="text-[13px]">{paymentBadge.label}</Badge>}
        >
          {payment ? (
            <>
              <dl>
                <DetailRow label="Provider" value={payment.paymentProvider || 'Razorpay'} />
                <DetailRow label="Method" value={paymentMethodLabel(payment.paymentMethod, '')} empty="Not paid yet" />
                <DetailRow label="Amount" value={formatMoney(payment.amount, currency)} />
                {refunded > 0 && <DetailRow label="Refunded" value={formatMoney(refunded, currency)} />}
                <DetailRow
                  label="Razorpay order"
                  mono
                  value={payment.razorpayOrderId && (
                    razorpayOrderUrl(payment.razorpayOrderId) ? (
                      <a href={razorpayOrderUrl(payment.razorpayOrderId) || undefined} target="_blank" rel="noreferrer" className="hover:text-primary inline-flex items-center gap-1">
                        {payment.razorpayOrderId} <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : payment.razorpayOrderId
                  )}
                  copy={payment.razorpayOrderId}
                  copyLabel="Razorpay order ID"
                />
                <DetailRow
                  label="Razorpay payment"
                  mono
                  empty="Not paid yet"
                  value={payment.razorpayPaymentId && (
                    <a href={razorpayPaymentUrl(payment.razorpayPaymentId) || '#'} target="_blank" rel="noreferrer" className="hover:text-primary inline-flex items-center gap-1">
                      {payment.razorpayPaymentId} <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  copy={payment.razorpayPaymentId}
                  copyLabel="Payment ID"
                />
                <DetailRow
                  label="Attempts"
                  value={
                    attempts.length === 0
                      ? 'None yet'
                      : `${attempts.length} total${failedAttempts ? ` · ${failedAttempts} failed` : ''}${payment.succeededOnAttempt ? ` · paid on #${payment.succeededOnAttempt}` : ''}`
                  }
                />
              </dl>
              {payment.errorMessage && payment.status !== 'Success' && (
                <p className="text-[13px] text-status-danger dark:text-status-danger-soft">
                  {payment.status === 'Failed' ? 'Closed: ' : 'Last failure: '}
                  {payment.errorMessage}
                </p>
              )}
              {(order.payments?.length || 0) > 1 && (
                <p className="text-sm text-ink-muted">This order has {order.payments!.length} payment records; the newest is shown.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-muted">No payment record is linked to this order.</p>
          )}
        </DetailSection>

        {/* Timeline */}
        <DetailSection title="Timeline" icon={<Clock className="w-4 h-4 text-primary" />}>
          <ol className="relative border-l border-border ml-1.5 space-y-3">
            {timeline.filter((t) => t.at).map((t) => (
              <li key={t.label} className="pl-4 relative">
                <span className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-primary" />
                <p className="text-[15px] font-medium text-ink">
                  {t.label}
                  {t.note && <span className="font-normal text-ink-muted"> {t.note}</span>}
                </p>
                <p className="text-[13px] text-ink-muted">{formatDateTime(t.at)}</p>
              </li>
            ))}
          </ol>
          {order.stockReleased && current !== 'Cancelled' && (
            <p className="text-sm text-ink-muted flex items-center gap-1.5">
              <Package className="w-3 h-3" /> Stock for this order has been released.
            </p>
          )}
        </DetailSection>
      </div>
    </Drawer>
  );
}
