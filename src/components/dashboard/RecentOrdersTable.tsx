'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  Search, 
  MoreVertical, 
  Eye, 
  Copy, 
  MapPin, 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  CreditCard, 
  Truck, 
  Package, 
} from 'lucide-react';
import { toast } from 'react-toastify';
import type { FulfillmentStatus, Order } from '../../types/order';
import { orderRef } from '../../lib/orderRef';
import { FULFILLMENT_LABELS, FULFILLMENT_STATUSES, FULFILLMENT_TONES, allowedNextStatuses, fulfillmentOf } from '../../lib/orderRules';

type StatusFilterOption = 'ALL' | FulfillmentStatus;

const getInitials = (firstName = '', lastName = ''): string => {
  const f = firstName ? firstName[0].toUpperCase() : 'U';
  const l = lastName ? lastName[0].toUpperCase() : '';
  return `${f}${l}`;
};

const getAvatarBg = (name = ''): string => {
  const colors = [
    'bg-canvas-muted text-ink border-border',
    'bg-primary/10 text-primary border-primary/25 dark:text-primary-300',
    'bg-status-info-bg text-status-info border-status-info-border dark:bg-status-info-deep dark:text-status-info-soft dark:border-status-info-deep',
    'bg-status-success-bg text-status-success border-status-success-border dark:bg-status-success-deep dark:text-status-success-soft dark:border-status-success-deep',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
  return colors[hash % colors.length];
};

const formatTimeAgo = (dateStr: string | undefined): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

export interface RecentOrdersTableProps {
  orders?: Order[];
  currency?: string;
  /** Opens the order details, where the status is changed (pick a status, then Save changes). */
  onSelectOrder: (order: Order) => void;
}

export default function RecentOrdersTable({
  orders = [],
  currency = '₹',
  onSelectOrder,
}: RecentOrdersTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const filterOptions: StatusFilterOption[] = ['ALL', ...FULFILLMENT_STATUSES];

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const orderNum = `${order.razorpayOrderId || ''} ${order.orderNumber || ''} ${order._id || ''}`.toLowerCase();
      const customer = `${order.address?.firstName || order.shippingAddress?.firstName || ''} ${order.address?.lastName || order.shippingAddress?.lastName || ''}`.toLowerCase();
      const email = (order.address?.email || order.shippingAddress?.email || '').toLowerCase();
      const city = (order.address?.city || order.shippingAddress?.city || '').toLowerCase();
      const query = searchTerm.toLowerCase().trim();

      const matchesSearch =
        !query ||
        orderNum.includes(query) ||
        customer.includes(query) ||
        email.includes(query) ||
        city.includes(query);

      const matchesStatus = statusFilter === 'ALL' || fulfillmentOf(order) === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, searchTerm, statusFilter]);

  const totalItems = filteredOrders.length;
  const totalPages = Math.ceil(totalItems / rowsPerPage) || 1;
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredOrders.slice(start, start + rowsPerPage);
  }, [filteredOrders, currentPage, rowsPerPage]);

  const handleCopyId = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    toast.success('Order ID copied');
    setActiveMenuId(null);
  };


  return (
    <div className="card overflow-hidden">
      {/* Table Header & Controls Bar */}
      <div className="p-5 sm:p-6 border-b border-border space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 className="text-h4">Recent Orders Stream</h2>
              <span className="badge badge-neutral px-2 py-0.5 text-[10px] uppercase tracking-wider">
                {orders.length} transactions
              </span>
            </div>
            <p className="text-body-sm mt-0.5">
              Real-time fulfillment ledger with quick actions
            </p>
          </div>

          <Link
            href="/orders"
            className="text-[13px] font-semibold font-body text-primary hover:text-brown dark:text-primary-300 transition-colors flex items-center gap-1 self-start sm:self-auto shrink-0"
          >
            <span>Full Order Desk &rarr;</span>
          </Link>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 pt-1">
          {/* Search Box */}
          <div className="relative flex-1 min-w-0 xl:max-w-md">
            <Search className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by Order ID, client, email, city..."
              value={searchTerm}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="form-input form-input-sm pl-10 pr-10 focus:bg-surface"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="btn btn-ghost btn-icon absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 p-0 text-base leading-none text-ink-muted"
              >
                &times;
              </button>
            )}
          </div>

          {/* Status Filter Chips */}
          <div className="segmented max-w-full overflow-x-auto scrollbar-none self-start xl:self-auto">
            {filterOptions.map((opt) => (
              <button
                key={opt}
                onClick={() => {
                  setStatusFilter(opt);
                  setCurrentPage(1);
                }}
                className={`segmented-item flex-none px-3.5 py-1.5 text-xs whitespace-nowrap ${
                  statusFilter === opt
                    ? 'segmented-item-active'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt === 'ALL' ? opt : FULFILLMENT_LABELS[opt]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="md:overflow-x-auto">
        <table className="table-base table-stack md:whitespace-nowrap text-[13px] text-ink-secondary">
          <thead className="table-head">
            <tr>
              <th className="px-5 py-3">Order ID &amp; placed</th>
              <th className="px-5 py-3">Customer &amp; location</th>
              <th className="px-5 py-3">Items &amp; total</th>
              <th className="px-5 py-3">Payment</th>
              <th className="px-5 py-3">Fulfillment</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedOrders.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-ink-muted">
                  <Package className="w-8 h-8 mx-auto text-ink-faint mb-2" />
                  <p className="text-h4 text-sm">No matching orders found</p>
                  <p className="text-xs text-ink-faint mt-1">Adjust search parameters or active filters</p>
                </td>
              </tr>
            ) : (
              paginatedOrders.map((order) => {
                const orderNum = orderRef(order);
                const firstName = order.address?.firstName || order.shippingAddress?.firstName || '';
                const lastName = order.address?.lastName || order.shippingAddress?.lastName || '';
                const customerName = `${firstName} ${lastName}`.trim() || 'Guest Customer';
                const city = order.address?.city || order.shippingAddress?.city || '';
                const country = order.address?.country || order.shippingAddress?.country || '';
                const itemsCount = order.items?.length || 0;
                const totalAmount = order.grandTotal || order.amount || 0;
                const paymentMethod = order.paymentMethod || (order.paymentProvider ? order.paymentProvider : 'Cash on Delivery');
                const isRefunded = order.paymentStatus === 'Refunded';
                const isPaid = order.paymentStatus === 'Paid' || (!isRefunded && order.payment === true);
                const paymentText = isRefunded ? '○ Refunded' : isPaid ? '● Paid' : '○ Pending';
                const fulfillment = fulfillmentOf(order);
                // The status is changed only in the order details (pick a status, then Save changes)
                const canChangeStatus = allowedNextStatuses(order).length > 0;
                const statusBadgeClasses = `badge-${FULFILLMENT_TONES[fulfillment]}`;

                return (
                  <tr
                    key={order._id}
                    onClick={() => onSelectOrder(order)}
                    className="table-row cursor-pointer group"
                  >
                    {/* Order ID & Creation Time */}
                    <td className="px-5 py-4 md:whitespace-nowrap" data-stack="title">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-heading text-[13px] font-semibold text-ink group-hover:text-primary transition-colors break-all">
                          {orderNum}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-ink-muted mt-0.5">
                        <Calendar className="w-3 h-3 text-ink-faint" />
                        <span>{formatTimeAgo(order.createdAt)}</span>
                      </div>
                    </td>

                    {/* Customer & Location */}
                    <td className="px-5 py-4" data-label="Customer" data-stack="full">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-heading font-semibold text-[11px] border shrink-0 ${getAvatarBg(
                            customerName
                          )}`}
                        >
                          {getInitials(firstName, lastName)}
                        </div>
                        <div className="min-w-0 md:max-w-[200px]">
                          <p className="font-semibold text-ink truncate">{customerName}</p>
                          <p className="text-xs text-ink-muted flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {city ? `${city}${country ? `, ${country}` : ''}` : 'Location N/A'}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Items & Total */}
                    <td className="px-5 py-4 whitespace-nowrap" data-label="Total">
                      <p className="font-heading font-semibold text-ink">
                        {currency}{totalAmount.toLocaleString('en-IN')}
                      </p>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {itemsCount} {itemsCount === 1 ? 'item' : 'items'}
                      </p>
                    </td>

                    {/* Payment Method & Status */}
                    <td className="px-5 py-4 md:whitespace-nowrap" data-label="Payment">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <CreditCard className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        <span className="font-medium text-ink truncate">{paymentMethod}</span>
                      </div>
                      <span
                        className={`badge mt-1 px-2 py-0.5 text-[10px] ${
                          isPaid
                            ? 'badge-success'
                            : isRefunded ? 'badge-neutral' : 'badge-warning'
                        }`}
                      >
                        {paymentText}
                      </span>
                    </td>

                    {/* Fulfillment Status Badge */}
                    <td className="px-5 py-4 whitespace-nowrap" data-label="Fulfillment">
                      <span
                        className={`badge px-2.5 py-0.5 text-[11px] ${statusBadgeClasses}`}
                      >
                        {FULFILLMENT_LABELS[fulfillment]}
                      </span>
                    </td>

                    {/* Row Action Menu */}
                    <td className="px-5 py-4 text-right whitespace-nowrap relative" data-stack="end">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(activeMenuId === order._id ? null : order._id);
                        }}
                        className="btn btn-ghost btn-icon p-2 max-md:flex max-md:ml-auto"
                        title="Actions"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {/* Dropdown Menu */}
                      {activeMenuId === order._id && (
                        <div
                          className="absolute right-0 md:right-5 bottom-full mb-1 md:bottom-auto md:mb-0 md:mt-1 w-48 bg-surface border border-border rounded-lg shadow-luxury-lg p-1.5 z-30 text-left animate-fadeIn"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => {
                              onSelectOrder(order);
                              setActiveMenuId(null);
                            }}
                            className="w-full px-3 py-2 text-[13px] font-body text-ink-secondary hover:bg-canvas hover:text-ink rounded-full flex items-center gap-2 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-ink-muted" />
                            <span>View Details</span>
                          </button>
                          <button
                            onClick={(e) => handleCopyId(e, orderNum)}
                            className="w-full px-3 py-2 text-[13px] font-body text-ink-secondary hover:bg-canvas hover:text-ink rounded-full flex items-center gap-2 cursor-pointer transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5 text-ink-muted" />
                            <span>Copy ID</span>
                          </button>
                          {canChangeStatus && (
                            <>
                              <div className="border-t border-border my-1"></div>
                              {/* Opens the order details: pick a status there, then Save changes */}
                              <button
                                onClick={() => {
                                  onSelectOrder(order);
                                  setActiveMenuId(null);
                                }}
                                className="w-full px-3 py-2 text-[13px] font-body text-status-info dark:text-status-info-soft hover:bg-status-info-bg dark:hover:bg-status-info-deep rounded-full flex items-center gap-2 cursor-pointer transition-colors"
                              >
                                <Truck className="w-3.5 h-3.5" />
                                <span>Update status</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Table Pagination Footer */}
      <div className="px-5 sm:px-6 py-4 border-t border-border bg-canvas/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] font-body text-ink-muted text-center sm:text-left">
        <div>
          Showing{' '}
          <strong className="font-heading font-semibold text-ink">
            {totalItems > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0}
          </strong>{' '}
          to{' '}
          <strong className="font-heading font-semibold text-ink">
            {Math.min(currentPage * rowsPerPage, totalItems)}
          </strong>{' '}
          of <strong className="font-heading font-semibold text-ink">{totalItems}</strong> entries
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <select
            value={rowsPerPage}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
              setRowsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="form-input form-input-sm w-auto h-9 pl-4 pr-3 text-xs bg-surface cursor-pointer"
          >
            <option value={5}>5 per page</option>
            <option value={10}>10 per page</option>
            <option value={20}>20 per page</option>
          </select>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="btn btn-secondary btn-icon p-2 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-heading font-semibold text-ink">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage >= totalPages}
              className="btn btn-secondary btn-icon p-2 disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
