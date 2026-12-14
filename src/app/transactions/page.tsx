'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { toast } from 'react-toastify';
import { AlertTriangle, CheckCircle2, ChevronRight, Download, ExternalLink, Percent, RefreshCw, Search, Timer, X, XCircle } from 'lucide-react';

import { useAdminAuth } from '../../context/AdminAuthContext';
import TransactionDetailsDrawer from '../../components/transactions/TransactionDetailsDrawer';
import { Avatar, Badge, Button, CopyButton, EmptyState, KpiCard, LineTabs, PageHeader, Pagination } from '../../components/ui';
import type { ApiError, ApiPagination } from '../../types';
import type {
  Transaction,
  TransactionListResponse,
  TransactionProviderFilter,
  TransactionStats,
  TransactionStatusFilter,
} from '../../types/transaction';
import { orderRef } from '../../lib/orderRef';
import { formatDate, formatDateTime, formatMoney, formatTime, fullName } from '../../lib/format';
import { amountMismatch, orderIdOf, orderOf, refundedAmount, transactionState, userOf, PAYMENT_STATUS_LABELS } from '../../lib/transactionRules';
import { paymentMethodLabel } from '../../lib/razorpay';
import { downloadCsv, toCsv } from '../../lib/csv';
import { fetchAllPages } from '../../lib/fetchAllPages';

const STATUS_TABS: { value: TransactionStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'Success', label: 'Paid' },
  { value: 'Initiated', label: 'Awaiting payment' },
  { value: 'Failed', label: 'Failed' },
  { value: 'Refunded', label: 'Refunded' },
];

const PROVIDERS: { value: TransactionProviderFilter; label: string }[] = [
  { value: 'ALL', label: 'All providers' },
  { value: 'Razorpay', label: 'Razorpay' },
  { value: 'COD', label: 'Cash on delivery (older)' },
  { value: 'Stripe', label: 'Stripe (older)' },
];

const EXPORT_PAGE_SIZE = 100;
const EXPORT_MAX_PAGES = 50;

export default function Transactions() {
  const { token, backendUrl, currency } = useAdminAuth();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<TransactionStats | null>(null);
  const [pagination, setPagination] = useState<ApiPagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TransactionStatusFilter>('ALL');
  const [providerFilter, setProviderFilter] = useState<TransactionProviderFilter>('ALL');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [selected, setSelected] = useState<Transaction | null>(null);

  // Deep link from an order: /transactions?search=order_…. Nothing is fetched until the link has been
  // read, so the first request already carries its search.
  const [linkRead, setLinkRead] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('search')?.trim();
    if (q) {
      setSearchTerm(q);
      setDebouncedSearch(q);
    }
    setLinkRead(true);
  }, []);

  // Only the newest request may update the page: an older response arriving late is dropped
  const listRequest = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, providerFilter, rowsPerPage]);

  const filterParams = useCallback(
    () => ({
      ...(statusFilter !== 'ALL' && { status: statusFilter }),
      ...(providerFilter !== 'ALL' && { provider: providerFilter }),
      ...(debouncedSearch && { search: debouncedSearch }),
    }),
    [statusFilter, providerFilter, debouncedSearch],
  );

  const fetchTransactions = useCallback(async (silent = false) => {
    if (!token || !linkRead) return;
    const requestId = ++listRequest.current;
    if (!silent) setLoading(true);
    try {
      const res = await axios.get<TransactionListResponse>(`${backendUrl}/api/v1/payment/list`, {
        headers: { token },
        params: { page, limit: rowsPerPage, ...filterParams() },
      });
      if (requestId !== listRequest.current) return;
      if (res.data.success && Array.isArray(res.data.data?.payments)) {
        const list = res.data.data.payments;
        setTransactions(list);
        setStats(res.data.data.stats);
        setPagination(res.data.pagination || null);
        setSelected((prev) => (prev ? list.find((t) => t._id === prev._id) || prev : prev));
      } else {
        toast.error(res.data.message || 'Failed to load payments');
      }
    } catch (err) {
      if (requestId !== listRequest.current) return;
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || 'Failed to load payments');
    } finally {
      if (requestId === listRequest.current) setLoading(false);
    }
  }, [backendUrl, token, linkRead, page, rowsPerPage, filterParams]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { items: all, truncated, total } = await fetchAllPages(async (p) => {
        const res = await axios.get<TransactionListResponse>(`${backendUrl}/api/v1/payment/list`, {
          headers: { token },
          params: { page: p, limit: EXPORT_PAGE_SIZE, ...filterParams() },
        });
        return { success: res.data.success, message: res.data.message, items: res.data.data?.payments || [], pagination: res.data.pagination };
      }, EXPORT_MAX_PAGES);
      const header = [
        'Created', 'Status', 'Amount', 'Refunded', 'Currency', 'Method', 'Provider', 'Razorpay order ID', 'Razorpay payment ID',
        'Attempts', 'Failed attempts', 'Paid on attempt', 'Last error', 'Extra payments to refund',
        'Customer', 'Customer email', 'Customer phone', 'Order ID', 'Order fulfillment', 'Order total', 'Ledger record ID',
      ];
      const rows = all.map((t) => {
        const o = orderOf(t);
        const u = userOf(t);
        return [
          formatDateTime(t.createdAt, ''), PAYMENT_STATUS_LABELS[t.status || ''] || t.status, t.amount, refundedAmount(t), t.currency,
          paymentMethodLabel(t.paymentMethod, ''), t.paymentProvider, t.razorpayOrderId, t.razorpayPaymentId,
          t.attempts?.length ?? 0, t.failedAttempts ?? 0, t.succeededOnAttempt ?? '', t.errorMessage, (t.extraPaymentIds || []).join(' '),
          u?.name || fullName(o?.shippingAddress), u?.email || o?.shippingAddress?.email, u?.phone,
          orderIdOf(t), o?.fulfillmentStatus, o?.grandTotal, t._id,
        ];
      });
      downloadCsv(`payments_${new Date().toISOString().slice(0, 10)}.csv`, toCsv(header, rows));
      if (truncated) {
        toast.warning(
          `Exported only the first ${all.length} of ${total ?? 'more'} payments (the export limit). Narrow the filters to export the rest.`,
          { autoClose: false },
        );
      } else {
        toast.success(`Exported ${all.length} ${all.length === 1 ? 'payment' : 'payments'}`);
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(`Export failed: ${error.response?.data?.message || error.message || 'unknown error'}. No file was saved.`);
    } finally {
      setExporting(false);
    }
  };

  // Ledger-wide figures from the server (they follow the provider filter, not status / search)
  const successCount = stats?.successCount || 0;
  const failedCount = stats?.failedCount || 0;
  const closed = successCount + failedCount;
  const scope = providerFilter === 'ALL' ? 'all time' : `all time · ${providerFilter}`;
  const plural = (n: number | undefined, word: string) => `${n ?? 0} ${word}${n === 1 ? '' : 's'}`;
  const toggleStatus = (st: TransactionStatusFilter) => setStatusFilter(statusFilter === st ? 'ALL' : st);

  const filtersActive = statusFilter !== 'ALL' || providerFilter !== 'ALL' || !!debouncedSearch;
  const resetFilters = () => {
    setStatusFilter('ALL');
    setProviderFilter('ALL');
    setSearchTerm('');
  };

  return (
    <div className="w-full max-w-full min-w-0 space-y-6 pb-12">
      <PageHeader
        title="Transactions"
        subtitle="Every Razorpay checkout, each payment attempt, and why it failed. Refunds are made in the Razorpay dashboard and recorded here automatically."
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Transactions' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a href="https://dashboard.razorpay.com/app/payments" target="_blank" rel="noreferrer" className="btn btn-md btn-secondary">
              Razorpay <ExternalLink className="w-4 h-4" />
            </a>
            <Button variant="secondary" size="md" onClick={exportCsv} loading={exporting} icon={<Download className="w-4 h-4" />}>
              Export
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => fetchTransactions(true)}
              disabled={loading}
              icon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          label="Collected"
          value={formatMoney(stats?.totalSuccessAmount, currency, 0)}
          note={`${plural(successCount, 'paid payment')}, ${scope}`}
          icon={<CheckCircle2 className="w-5 h-5" />}
          tone="success"
          onClick={() => toggleStatus('Success')}
          active={statusFilter === 'Success'}
        />
        <KpiCard
          label="Awaiting payment"
          value={stats?.initiatedCount ?? '—'}
          note="Checkouts still open"
          icon={<Timer className="w-5 h-5" />}
          tone="warning"
          onClick={() => toggleStatus('Initiated')}
          active={statusFilter === 'Initiated'}
        />
        <KpiCard
          label="Failed or expired"
          value={failedCount}
          note="Cancelled or never paid"
          icon={<XCircle className="w-5 h-5" />}
          tone="danger"
          onClick={() => toggleStatus('Failed')}
          active={statusFilter === 'Failed'}
        />
        <KpiCard
          label="Success rate"
          value={closed ? `${Math.round((successCount / closed) * 100)}%` : '—'}
          note="Paid out of all closed checkouts"
          icon={<Percent className="w-5 h-5" />}
          tone="primary"
        />
      </div>

      <section className="panel" aria-label="Payments">
        <LineTabs
          ariaLabel="Payment status"
          value={statusFilter}
          onChange={setStatusFilter}
          items={STATUS_TABS}
        />

        <div className="toolbar">
          <div className="search-field">
            <Search />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by order ID (order_…), payment ID (pay_…) or record ID"
              className="form-input"
              aria-label="Search payments"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value as TransactionProviderFilter)}
              className="form-input h-11 w-auto pr-10 cursor-pointer"
              aria-label="Provider"
            >
              {PROVIDERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            {filtersActive && (
              <Button variant="ghost" size="md" onClick={resetFilters} icon={<X className="w-4 h-4" />}>
                Clear
              </Button>
            )}
          </div>
        </div>

        <div className="toolbar-meta">
          <span>
            <strong className="font-semibold text-ink tabular-nums">{plural(pagination?.total ?? transactions.length, 'payment')}</strong>
            {statusFilter !== 'ALL' && <> · {PAYMENT_STATUS_LABELS[statusFilter] || statusFilter}</>}
            {providerFilter !== 'ALL' && <> · {providerFilter}</>}
          </span>
          <label className="flex items-center gap-2">
            Rows per page
            <select
              value={rowsPerPage}
              onChange={(e) => setRowsPerPage(Number(e.target.value))}
              className="form-input h-9 w-auto pl-3 pr-8 text-sm cursor-pointer"
            >
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table table-stack">
            <thead>
              <tr>
                <th>Date</th>
                <th>Razorpay order</th>
                <th>Payment</th>
                <th>Customer</th>
                <th className="text-right!">Amount</th>
                <th>Status</th>
                <th><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && transactions.length === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} aria-hidden="true">
                    <td colSpan={7}>
                      <div className="h-11 rounded-lg bg-canvas-muted animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10">
                    <EmptyState
                      title={filtersActive ? 'No payments match' : 'No payments yet'}
                      description={
                        filtersActive
                          ? 'Payment IDs (pay_…) must match exactly; Razorpay order IDs can be partial.'
                          : 'A record appears here as soon as a customer starts checkout.'
                      }
                      actionLabel={filtersActive ? 'Clear filters' : undefined}
                      onAction={filtersActive ? resetFilters : undefined}
                    />
                  </td>
                </tr>
              ) : (
                transactions.map((txn) => {
                  const state = transactionState(txn);
                  const order = orderOf(txn);
                  const user = userOf(txn);
                  const attempts = txn.attempts?.length || 0;
                  const failed = txn.failedAttempts || 0;
                  const extra = txn.extraPaymentIds?.length || 0;
                  const mismatch = amountMismatch(txn);
                  const ref = txn.razorpayOrderId || orderRef(order);
                  const orderLinkTarget = order?.razorpayOrderId || orderIdOf(txn);
                  const customer = user?.name || fullName(order?.shippingAddress) || 'Customer';
                  const email = user?.email || order?.shippingAddress?.email;
                  return (
                    <tr key={txn._id} onClick={() => setSelected(txn)} className="cursor-pointer group">
                      <td data-label="Date">
                        <span className="cell-main whitespace-nowrap">{formatDate(txn.createdAt)}</span>
                        <span className="cell-sub">{formatTime(txn.createdAt)}</span>
                      </td>
                      <td data-label="Razorpay order" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1">
                          <span className="cell-mono">{ref}</span>
                          <CopyButton value={ref} label="Order ID" />
                        </div>
                        {orderLinkTarget ? (
                          <Link href={`/orders?search=${encodeURIComponent(orderLinkTarget)}&open=1`} className="cell-sub text-primary hover:underline dark:text-primary-300">
                            View order →
                          </Link>
                        ) : (
                          <span className="cell-sub">Order deleted</span>
                        )}
                      </td>
                      <td data-label="Payment" onClick={(e) => e.stopPropagation()}>
                        {txn.razorpayPaymentId ? (
                          <div className="flex items-center gap-1">
                            <span className="cell-mono font-medium">{txn.razorpayPaymentId}</span>
                            <CopyButton value={txn.razorpayPaymentId} label="Payment ID" />
                          </div>
                        ) : (
                          <span className="cell-main text-ink-faint font-normal">Not paid</span>
                        )}
                        <span className="cell-sub">
                          {[
                            paymentMethodLabel(txn.paymentMethod, ''),
                            txn.paymentProvider && txn.paymentProvider !== 'Razorpay' ? txn.paymentProvider : '',
                            attempts > 1 || failed ? plural(attempts, 'attempt') : '',
                          ].filter(Boolean).join(' · ') || 'No attempt yet'}
                        </span>
                      </td>
                      <td data-label="Customer">
                        <div className="flex items-center gap-3 min-w-0 max-w-[260px]">
                          <Avatar name={customer} email={email} className="hidden md:inline-flex" />
                          <div className="min-w-0">
                            <span className="cell-main truncate">{customer}</span>
                            <span className="cell-sub truncate">{email || user?.phone || '—'}</span>
                          </div>
                        </div>
                      </td>
                      <td data-label="Amount" className="md:text-right">
                        <span className="cell-money">{formatMoney(txn.amount, currency)}</span>
                      </td>
                      <td data-label="Status">
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge variant={state.tone} dot className="text-[13px]">{state.label}</Badge>
                          {failed > 0 && txn.status !== 'Success' && (
                            <span className="text-[13px] text-status-danger dark:text-status-danger-soft truncate max-w-[220px]" title={txn.errorMessage || undefined}>
                              {plural(failed, 'failed attempt')}
                            </span>
                          )}
                          {txn.status === 'Failed' && txn.errorMessage && (
                            <span className="text-[13px] text-ink-muted truncate max-w-[220px]" title={txn.errorMessage}>{txn.errorMessage}</span>
                          )}
                          {txn.succeededOnAttempt && txn.succeededOnAttempt > 1 && (
                            <span className="text-[13px] text-ink-muted">Paid on attempt {txn.succeededOnAttempt}</span>
                          )}
                          {txn.status === 'Success' && refundedAmount(txn) > 0 && (
                            <span className="text-[13px] text-ink-muted">Partially refunded {formatMoney(refundedAmount(txn), currency)}</span>
                          )}
                          {extra > 0 && (
                            <Badge variant="danger" className="text-[13px]" title="The customer paid more than once: refund the extra payment in Razorpay">
                              <AlertTriangle className="w-3.5 h-3.5 inline -mt-0.5" /> Paid {extra + 1}×
                            </Badge>
                          )}
                          {mismatch && <Badge variant="danger" className="text-[13px]">Amount ≠ order total</Badge>}
                        </div>
                      </td>
                      <td className="text-right" data-stack="end">
                        <span className="btn btn-ghost btn-icon text-ink-faint group-hover:text-primary" aria-hidden="true">
                          <ChevronRight className="w-5 h-5" />
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {pagination && (pagination.totalPages || 0) > 1 && (
          <div className="px-4 sm:px-5 border-t border-border">
            <Pagination pagination={pagination} onPageChange={setPage} loading={loading} />
          </div>
        )}
      </section>

      <TransactionDetailsDrawer transaction={selected} isOpen={Boolean(selected)} onClose={() => setSelected(null)} currency={currency} />
    </div>
  );
}
