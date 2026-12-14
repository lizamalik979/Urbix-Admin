'use client';

import React, { useState, useEffect } from 'react';
import { X, RotateCcw, AlertTriangle } from 'lucide-react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { Button } from '../ui';
import type { ApiError } from '../../types';
import type { Transaction, RefundResponse, RefundResult } from '../../types/transaction';

export interface RefundModalProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
  backendUrl: string;
  token: string;
  currency?: string;
  onSuccess?: (result: RefundResult) => void;
}

export default function RefundModal({
  transaction,
  isOpen,
  onClose,
  backendUrl,
  token,
  currency = '$',
  onSuccess,
}: RefundModalProps) {
  const [reason, setReason] = useState('Customer requested return & refund');
  // Holds a number when defaulted, the raw input string once edited; always read through Number()
  const [amount, setAmount] = useState<number | string>(0);
  const [restock, setRestock] = useState(false);
  const [loading, setLoading] = useState(false);

  const charged = Number(transaction?.amount || 0);
  const alreadyRefunded = Number(transaction?.amountRefunded || 0);
  const refundable = Math.max(0, Math.round((charged - alreadyRefunded) * 100) / 100);
  const fulfillment = transaction?.orderId?.fulfillmentStatus;
  const isDelivered = fulfillment === 'Delivered';

  // Default to the remaining refundable balance whenever a different payment is opened
  useEffect(() => {
    setAmount(refundable);
    setRestock(false);
  }, [transaction?._id, refundable]);

  if (!isOpen || !transaction) return null;

  const isFullRefund = Number(amount) >= refundable - 0.005;
  const isCod = transaction.paymentProvider === 'COD';

  const txnId = transaction.transactionId || transaction._id;
  const orderNumber = transaction.orderId?.orderNumber || (transaction.orderId?._id ? `#ORD-${transaction.orderId._id.slice(-6).toUpperCase()}` : 'N/A');

  const handleRefundSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = Number(amount);
    if (!(value > 0) || value > refundable + 0.005) {
      toast.error(`Refund amount must be between ${currency}0.01 and ${currency}${refundable.toFixed(2)}`);
      return;
    }

    try {
      setLoading(true);
      const res = await axios.post<RefundResponse>(
        `${backendUrl}/api/v1/payment/refund`,
        {
          paymentId: transaction._id,
          amount: value,
          reason: reason.trim(),
          ...(isDelivered && { restock }),
        },
        { headers: { token } }
      );

      if (res.data.success) {
        toast.success(res.data.message || 'Refund processed successfully');
        if (onSuccess) onSuccess(res.data.data);
        onClose();
      } else {
        toast.error(res.data.message || 'Refund execution failed');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message || error.message || 'Refund processing failed'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-ink/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md bg-canvas rounded-2xl shadow-2xl border border-hairline overflow-hidden z-10 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 border-b border-hairline flex items-center justify-between bg-canvas-subtle">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-rose-50 text-rose-700 rounded-lg border border-rose-200">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-medium text-ink font-display">Process Client Refund</h2>
              <p className="text-[11px] text-ink-muted">Order {orderNumber}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-ink-muted hover:text-ink rounded-lg hover:bg-canvas-muted transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleRefundSubmit} className="p-6 space-y-4 text-xs font-sans">
          {/* Warning banner */}
          <div className="flex items-start gap-2.5 p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl text-amber-900 text-[11px] leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              {isCod ? (
                <>Cash on delivery has no gateway to reverse: the refund is <strong>recorded</strong> and you return the money to the customer yourself.</>
              ) : (
                <>The refund is sent to {transaction.paymentProvider} and returns money to the customer.</>
              )}{' '}
              {isFullRefund
                ? isDelivered
                  ? <>A full refund marks the order <strong>Refunded</strong>; tick &quot;Restock&quot; if the goods came back.</>
                  : <>A full refund marks the order <strong>Refunded</strong>, cancels it and restocks its items.</>
                : <>A partial refund marks it <strong>Partially refunded</strong> and leaves the order as it is.</>}
            </p>
          </div>

          {/* Transaction Metadata Card */}
          <div className="bg-canvas-subtle p-3.5 rounded-xl border border-hairline space-y-1.5">
            <div className="flex justify-between">
              <span className="text-ink-muted">Transaction ID:</span>
              <span className="font-mono font-medium text-ink truncate max-w-[180px]">{txnId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Gateway:</span>
              <span className="font-medium text-ink">{transaction.paymentProvider}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Original Charge:</span>
              <strong className="text-ink font-display text-sm">{currency}{charged.toFixed(2)}</strong>
            </div>
            {alreadyRefunded > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-muted">Already Refunded:</span>
                <span className="font-medium text-ink">{currency}{alreadyRefunded.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-ink-muted">Refundable Balance:</span>
              <strong className="text-ink">{currency}{refundable.toFixed(2)}</strong>
            </div>
          </div>

          {/* Refund Amount Input */}
          <div>
            <label className="block text-ink font-medium text-[11px] uppercase tracking-wider mb-1">
              Refund Amount ({currency})
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted font-bold">
                {currency}
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={refundable}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full pl-8 pr-3 py-2.5 bg-white border border-hairline rounded-xl text-ink font-medium text-sm focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {isDelivered && isFullRefund && (
            <label className="flex items-center gap-2 text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={restock}
                onChange={(e) => setRestock(e.target.checked)}
                className="w-4 h-4 accent-current"
              />
              <span>Restock items (the customer returned the goods)</span>
            </label>
          )}

          {/* Reason Input */}
          <div>
            <label className="block text-ink font-medium text-[11px] uppercase tracking-wider mb-1">
              Disbursement Reason
            </label>
            <textarea
              rows={3}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="State rationale for refund auditing..."
              required
              className="w-full p-3 bg-white border border-hairline rounded-xl text-ink text-xs focus:border-accent focus:outline-none resize-none"
            />
          </div>

          {/* Modal Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-hairline">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              type="submit"
              disabled={loading || refundable <= 0}
            >
              {loading ? 'Executing...' : isFullRefund ? 'Authorize Full Refund' : 'Authorize Partial Refund'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
