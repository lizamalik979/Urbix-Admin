'use client';

import React, { useState, useEffect } from 'react';
import { 
  X, 
  Package, 
  MapPin, 
  User, 
  Phone, 
  Mail, 
  CreditCard, 
  Printer, 
  Copy, 
  Check, 
} from 'lucide-react';
import { toast } from 'react-toastify';
import { Button, Badge } from '../ui';
import type { ApiError } from '../../types';
import type { ImageSource, Order, OrderStatusValue } from '../../types/order';

const getImageSrc = (img: ImageSource | undefined): string | null => {
  if (!img) return null;
  if (Array.isArray(img)) return getImageSrc(img[0]);
  if (typeof img === 'object' && img?.src) return img.src;
  // An object without a truthy src falls through unchanged, exactly as in the JS original
  return img as string;
};

export interface OrderDetailsDrawerProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  currency?: string;
  /**
   * Persists the new status. Resolve to `undefined` to have the drawer show its own success toast;
   * resolve to a boolean when the parent already toasted (false = rejected). Throw on failure.
   */
  onUpdateStatus: (orderId: string, status: OrderStatusValue) => Promise<boolean | void>;
}

export default function OrderDetailsDrawer({
  order,
  isOpen,
  onClose,
  currency = '$',
  onUpdateStatus,
}: OrderDetailsDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<OrderStatusValue>(order?.fulfillmentStatus || 'Pending');

  // Re-sync the picker when a different order (or a new status) is shown
  useEffect(() => {
    const legacyMap: Record<string, OrderStatusValue> = { 'Order Placed': 'Pending', Packing: 'Processing', 'Out for delivery': 'Shipped' };
    const st = order?.fulfillmentStatus || order?.status || 'Pending';
    setSelectedStatus(legacyMap[st] || st);
  }, [order?._id, order?.fulfillmentStatus, order?.status]);

  if (!isOpen || !order) return null;

  const orderNum = order.orderNumber || (order._id ? `#ORD-${order._id.slice(-6).toUpperCase()}` : '#ORD');
  const dateFormatted = order.createdAt ? new Date(order.createdAt).toLocaleString() : 'N/A';
  const customerName = `${order.address?.firstName || order.shippingAddress?.firstName || 'Customer'} ${order.address?.lastName || order.shippingAddress?.lastName || ''}`.trim();
  const email = order.address?.email || order.shippingAddress?.email || 'N/A';
  const phone = order.address?.phone || order.shippingAddress?.phone || 'N/A';
  const street = order.address?.street || order.shippingAddress?.street || '';
  const city = order.address?.city || order.shippingAddress?.city || '';
  const state = order.address?.state || order.shippingAddress?.state || '';
  const zipcode = order.address?.zipcode || order.shippingAddress?.zipcode || '';
  const country = order.address?.country || order.shippingAddress?.country || '';

  const isPaid = ['Paid', 'Partially_Refunded'].includes(order.paymentStatus ?? '') || order.payment === true;
  const paymentLabel = ({
    Paid: 'Paid',
    Partially_Refunded: 'Partially refunded',
    Refunded: 'Refunded',
  } as Record<string, string | undefined>)[order.paymentStatus ?? ''] || (isPaid ? 'Paid' : 'Unpaid / Pending');
  // Mirrors the backend's allowed transitions; Delivered and Cancelled are final,
  // and paid orders are cancelled by refunding them from Transactions
  const legacy: Record<string, OrderStatusValue> = { 'Order Placed': 'Pending', Packing: 'Processing', 'Out for delivery': 'Shipped' };
  const currentStatus: OrderStatusValue = legacy[order.fulfillmentStatus || order.status || ''] || order.fulfillmentStatus || order.status || 'Pending';
  const transitions: Record<string, OrderStatusValue[]> = {
    Pending: ['Processing', 'Shipped', 'Delivered', 'Cancelled'],
    Processing: ['Pending', 'Shipped', 'Delivered', 'Cancelled'],
    Shipped: ['Processing', 'Delivered', 'Cancelled'],
    Delivered: [],
    Cancelled: [],
  };
  const allowedStatuses = [currentStatus, ...(transitions[currentStatus] || []).filter((st) => !(st === 'Cancelled' && isPaid))];
  const statusLocked = (transitions[currentStatus] || []).length === 0 || order.sellerCanUpdate === false;
  const paymentMethod = order.paymentMethod || (order.paymentProvider ? order.paymentProvider : 'Cash on Delivery');
  const items = order.items || [];
  const grandTotal = order.grandTotal || order.amount || 0;
  const subTotal = order.subTotal || grandTotal;
  const shippingCost = order.shippingCost || 0;

  const handleCopyId = () => {
    navigator.clipboard.writeText(orderNum);
    setCopied(true);
    toast.success('Order number copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveStatus = async () => {
    try {
      setUpdating(true);
      // The parent shows its own success / error toast and returns false when the update was rejected
      const result = await onUpdateStatus(order._id, selectedStatus);
      if (result === undefined) toast.success(`Fulfillment status updated to ${selectedStatus}`);
    } catch (err) {
      const error = err as ApiError;
      toast.error(error?.response?.data?.message || 'Failed to update order status');
    } finally {
      setUpdating(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-neutral-950/50 backdrop-blur-xs transition-opacity animate-fadeIn"
        onClick={onClose}
      />

      {/* Drawer Container */}
      <div className="relative w-full max-w-xl bg-neutral-50 dark:bg-neutral-950 h-full shadow-2xl z-10 flex flex-col justify-between overflow-hidden animate-fadeIn border-l border-neutral-200 dark:border-neutral-850">
        {/* Drawer Header */}
        <div className="p-5 border-b border-neutral-200 dark:border-neutral-850 flex items-center justify-between bg-white dark:bg-neutral-975">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-lg font-medium text-neutral-950 dark:text-neutral-50 tracking-tight">{orderNum}</h2>
              <button
                onClick={handleCopyId}
                className="text-neutral-500 hover:text-neutral-950 dark:hover:text-white p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-900 transition cursor-pointer"
                title="Copy Order ID"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-status-success" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Placed on {dateFormatted}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-500 hover:text-neutral-950 dark:hover:text-white rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm">
          {/* Status Quick Control */}
          <div className="bg-white dark:bg-neutral-975 p-4 rounded-xl border border-neutral-200 dark:border-neutral-850 space-y-3 shadow-[0_1px_3px_rgba(20,10,6,0.04)]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                Fulfillment Status
              </span>
              <span
                className={`text-[10px] px-2.5 py-0.5 rounded-xs font-semibold uppercase tracking-wider border ${
                  selectedStatus === 'Delivered'
                    ? 'bg-status-success-bg text-status-success border-status-success-border'
                    : selectedStatus === 'Shipped'
                    ? 'bg-status-info-bg text-status-info border-status-info-border'
                    : selectedStatus === 'Cancelled'
                    ? 'bg-status-danger-bg text-status-danger border-status-danger-border'
                    : 'bg-status-warning-bg text-status-warning border-status-warning-border'
                }`}
              >
                {selectedStatus}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedStatus}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSelectedStatus(e.target.value)}
                disabled={statusLocked}
                className="flex-1 text-xs px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-md focus:border-primary outline-none text-neutral-950 disabled:opacity-60"
              >
                {[
                  ['Pending', 'Pending Confirmation'],
                  ['Processing', 'Processing / Tailoring'],
                  ['Shipped', 'Dispatched / In Transit'],
                  ['Delivered', 'Delivered \u2022 Complete'],
                  ['Cancelled', 'Cancelled'],
                ]
                  .filter(([value]) => allowedStatuses.includes(value))
                  .map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
              </select>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveStatus}
                loading={updating}
                disabled={updating || statusLocked || selectedStatus === currentStatus}
              >
                Update
              </Button>
            </div>
            {(statusLocked || isPaid || order.requiresRefund) && (
              <p className="mt-2 text-[11px] text-neutral-500">
                {order.requiresRefund
                  ? 'Refund required: this order was paid after it had been cancelled. Refund it from Transactions.'
                  : order.sellerCanUpdate === false
                    ? "This order includes other sellers' items, so only an admin can change its status."
                    : statusLocked
                      ? `${currentStatus} orders can't change status.`
                      : 'To cancel a paid order, refund the payment from Transactions (a full refund cancels and restocks it).'}
              </p>
            )}
          </div>

          {/* Customer & Shipping Details */}
          <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3 shadow-[0_1px_3px_rgba(20,10,6,0.04)]">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-primary" />
              Client &amp; Shipping Profile
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-neutral-700">
              <div>
                <p className="font-serif font-medium text-neutral-950 text-sm">{customerName}</p>
                <p className="mt-1 flex items-center gap-1.5 text-neutral-500">
                  <Mail className="w-3.5 h-3.5 text-neutral-400" />
                  {email}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-neutral-500">
                  <Phone className="w-3.5 h-3.5 text-neutral-400" />
                  {phone}
                </p>
              </div>
              <div className="border-t sm:border-t-0 sm:border-l sm:border-neutral-200 sm:pl-3 pt-2 sm:pt-0">
                <p className="font-semibold text-neutral-950 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-primary" />
                  Delivery Destination:
                </p>
                <p className="text-neutral-700 mt-1 leading-relaxed">
                  {street && `${street}, `}
                  {city && `${city}, `}
                  {state && `${state} `}
                  {zipcode && `- ${zipcode}, `}
                  {country}
                </p>
              </div>
            </div>
          </div>

          {/* Itemized Line Items */}
          <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3 shadow-[0_1px_3px_rgba(20,10,6,0.04)]">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-primary" />
              Curated Pieces ({items.length})
            </h3>
            <div className="divide-y divide-neutral-200">
              {items.map((item, idx) => {
                const img = getImageSrc(item.image);
                const itemPrice = item.priceAtTimeOfPurchase || item.price || 0;
                const lineTotal = itemPrice * (item.quantity || 1);
                return (
                  <div key={idx} className="py-2.5 flex items-center gap-3">
                    <div className="w-12 h-12 bg-neutral-50 rounded-md border border-neutral-200 overflow-hidden shrink-0 flex items-center justify-center">
                      {img ? (
                        <img src={img} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Package className="w-5 h-5 text-neutral-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-serif font-medium text-neutral-950 truncate">
                        {item.name || 'Product Item'}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {item.size ? `Size: ${item.size} • ` : ''}
                        Qty: <strong className="text-neutral-950">{item.quantity || 1}</strong>
                        {' '}&times; {currency}{itemPrice.toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-neutral-950">
                        {currency}{lineTotal.toLocaleString()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Payment & Financial Summary */}
          <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3 shadow-[0_1px_3px_rgba(20,10,6,0.04)]">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-primary" />
              Financial Settlement
            </h3>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-neutral-500">
                <span>Pieces Subtotal</span>
                <span className="text-neutral-950">{currency}{subTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>Complimentary Delivery</span>
                <span className="text-neutral-950">{shippingCost ? `${currency}${shippingCost}` : 'Free'}</span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>Payment Method</span>
                <span className="font-medium text-neutral-950">{paymentMethod}</span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>Settlement Status</span>
                <span className={`font-semibold ${isPaid ? 'text-status-success' : 'text-status-warning'}`}>
                  {paymentLabel}
                </span>
              </div>
              <div className="border-t border-neutral-200 pt-2 flex justify-between font-serif text-sm font-semibold text-neutral-950">
                <span>Grand Total</span>
                <span>{currency}{grandTotal.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-4 border-t border-neutral-200 dark:border-neutral-850 bg-white dark:bg-neutral-975 flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            icon={<Printer className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />}
          >
            Print Dossier
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={onClose}
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
