'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  Search, 
  MoreVertical, 
  Eye, 
  Copy, 
  Check, 
  MapPin, 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  CreditCard, 
  Truck, 
  Package, 
} from 'lucide-react';
import { toast } from 'react-toastify';
import type { ApiError } from '../../types';
import type { FulfillmentStatus, Order, OrderStatusValue } from '../../types/order';

type StatusFilterOption = 'ALL' | FulfillmentStatus;

const getInitials = (firstName = '', lastName = ''): string => {
  const f = firstName ? firstName[0].toUpperCase() : 'U';
  const l = lastName ? lastName[0].toUpperCase() : '';
  return `${f}${l}`;
};

const getAvatarBg = (name = ''): string => {
  const colors = [
    'bg-neutral-100 text-neutral-950 border-neutral-200',
    'bg-primary-50 text-primary border-primary/30',
    'bg-status-info-bg text-status-info border-status-info-border',
    'bg-status-success-bg text-status-success border-status-success-border',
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
  onSelectOrder: (order: Order) => void;
  /** Persists a status change; rejects (e.g. an axios error) when the update fails. */
  onUpdateStatus: (orderId: string, status: OrderStatusValue) => Promise<unknown>;
}

export default function RecentOrdersTable({
  orders = [],
  currency = '$',
  onSelectOrder,
  onUpdateStatus,
}: RecentOrdersTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const filterOptions: StatusFilterOption[] = ['ALL', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const orderNum = (order.orderNumber || order._id || '').toLowerCase();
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

      const fulfillment = order.fulfillmentStatus || order.status || 'Pending';
      const matchesStatus =
        statusFilter === 'ALL' || fulfillment.toLowerCase() === statusFilter.toLowerCase();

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

  const handleQuickStatus = async (e: React.MouseEvent<HTMLButtonElement>, orderId: string, status: FulfillmentStatus) => {
    e.stopPropagation();
    setActiveMenuId(null);
    try {
      await onUpdateStatus(orderId, status);
      toast.success(`Updated order to ${status}`);
    } catch (err) {
      const error = err as ApiError;
      // e.g. 409 "can't ship an unpaid online order" or 403 for multi-seller orders
      toast.error(error?.response?.data?.message || error?.message || 'Failed to update status');
    }
  };

  return (
    <div className="bg-white dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-850 shadow-[0_1px_3px_rgba(20,10,6,0.04)] overflow-hidden">
      {/* Table Header & Controls Bar */}
      <div className="p-5 border-b border-neutral-200 dark:border-neutral-850 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-base font-medium text-neutral-950 dark:text-neutral-50 tracking-tight">Recent Orders Stream</h2>
              <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-xs bg-neutral-50 dark:bg-neutral-900 text-neutral-500 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-850">
                {orders.length} transactions
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-sans">
              Real-time fulfillment ledger with quick actions
            </p>
          </div>

          <Link
            href="/orders"
            className="text-xs font-semibold text-neutral-950 dark:text-neutral-50 hover:text-primary transition-colors flex items-center gap-1 self-start sm:self-auto"
          >
            <span>Full Order Desk &rarr;</span>
          </Link>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Order ID, client, email, city..."
              value={searchTerm}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs pl-8 pr-3 py-2 bg-neutral-50 dark:bg-neutral-975 border border-neutral-200 dark:border-neutral-850 rounded-md focus:bg-white dark:focus:bg-neutral-950 focus:border-primary focus:ring-1 focus:ring-primary/30 outline-none text-neutral-950 dark:text-neutral-50"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-neutral-50"
              >
                &times;
              </button>
            )}
          </div>

          {/* Status Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {filterOptions.map((opt) => (
              <button
                key={opt}
                onClick={() => {
                  setStatusFilter(opt);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 text-xs uppercase tracking-wider font-medium rounded-xs whitespace-nowrap transition cursor-pointer ${
                  statusFilter === opt
                    ? 'bg-neutral-950 text-neutral-50 shadow-xs'
                    : 'bg-neutral-50 text-neutral-500 hover:bg-neutral-100 border border-neutral-200'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-neutral-700 dark:text-neutral-300">
          <thead className="bg-neutral-50 dark:bg-neutral-975 text-xs font-medium text-neutral-500 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-850">
            <tr>
              <th className="px-5 py-3">Order ID &amp; placed</th>
              <th className="px-5 py-3">Customer &amp; location</th>
              <th className="px-5 py-3">Items &amp; total</th>
              <th className="px-5 py-3">Payment</th>
              <th className="px-5 py-3">Fulfillment</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 dark:divide-neutral-850">
            {paginatedOrders.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-neutral-500 dark:text-neutral-400">
                  <Package className="w-8 h-8 mx-auto text-neutral-300 dark:text-neutral-700 mb-2" />
                  <p className="font-serif text-sm font-medium text-neutral-950 dark:text-neutral-50">No matching orders found</p>
                  <p className="text-xs text-neutral-400 mt-1">Adjust search parameters or active filters</p>
                </td>
              </tr>
            ) : (
              paginatedOrders.map((order) => {
                const orderNum = order.orderNumber || `#ORD-${order._id.slice(-6).toUpperCase()}`;
                const firstName = order.address?.firstName || order.shippingAddress?.firstName || '';
                const lastName = order.address?.lastName || order.shippingAddress?.lastName || '';
                const customerName = `${firstName} ${lastName}`.trim() || 'Guest Customer';
                const city = order.address?.city || order.shippingAddress?.city || '';
                const country = order.address?.country || order.shippingAddress?.country || '';
                const itemsCount = order.items?.length || 0;
                const totalAmount = order.grandTotal || order.amount || 0;
                const paymentMethod = order.paymentMethod || (order.paymentProvider ? order.paymentProvider : 'Cash on Delivery');
                const isPaid = ['Paid', 'Partially_Refunded'].includes(order.paymentStatus ?? '') || order.payment === true;
                const paymentText = order.paymentStatus === 'Partially_Refunded'
                  ? '● Part refunded'
                  : order.paymentStatus === 'Refunded'
                    ? '○ Refunded'
                    : isPaid ? '● Paid' : '○ Pending';
                const fs = order.fulfillmentStatus || order.status;
                const statusIsFinal = fs === 'Delivered' || fs === 'Cancelled' || order.sellerCanUpdate === false;
                const fulfillment = order.fulfillmentStatus || order.status || 'Pending';

                let statusBadgeClasses = 'bg-status-warning-bg text-status-warning border-status-warning-border dark:bg-status-warning-deep dark:text-status-warning-soft dark:border-status-warning-deep';
                if (fulfillment === 'Shipped') {
                  statusBadgeClasses = 'bg-status-info-bg text-status-info border-status-info-border dark:bg-status-info-deep dark:text-status-info-soft dark:border-status-info-deep';
                } else if (fulfillment === 'Delivered') {
                  statusBadgeClasses = 'bg-status-success-bg text-status-success border-status-success-border dark:bg-status-success-deep dark:text-status-success-soft dark:border-status-success-deep';
                } else if (fulfillment === 'Cancelled') {
                  statusBadgeClasses = 'bg-status-danger-bg text-status-danger border-status-danger-border dark:bg-status-danger-deep dark:text-status-danger-soft dark:border-status-danger-deep';
                }

                return (
                  <tr
                    key={order._id}
                    onClick={() => onSelectOrder(order)}
                    className="hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer group"
                  >
                    {/* Order ID & Creation Time */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-neutral-950 dark:text-neutral-50 group-hover:text-primary transition-colors">
                          {orderNum}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 mt-0.5">
                        <Calendar className="w-3 h-3 text-neutral-400" />
                        <span>{formatTimeAgo(order.createdAt)}</span>
                      </div>
                    </td>

                    {/* Customer & Location */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-[10px] border shrink-0 ${getAvatarBg(
                            customerName
                          )}`}
                        >
                          {getInitials(firstName, lastName)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-neutral-950 truncate">{customerName}</p>
                          <p className="text-[11px] text-neutral-500 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {city ? `${city}${country ? `, ${country}` : ''}` : 'Location N/A'}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Items & Total */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <p className="font-medium text-neutral-950">
                        {currency}{totalAmount.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {itemsCount} {itemsCount === 1 ? 'item' : 'items'}
                      </p>
                    </td>

                    {/* Payment Method & Status */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-neutral-500" />
                        <span className="font-medium text-neutral-950">{paymentMethod}</span>
                      </div>
                      <span
                        className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-xs border ${
                          isPaid
                            ? 'bg-status-success-bg text-status-success border-status-success-border'
                            : 'bg-status-warning-bg text-status-warning border-status-warning-border'
                        }`}
                      >
                        {paymentText}
                      </span>
                    </td>

                    {/* Fulfillment Status Badge */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-xs text-[10px] font-semibold uppercase tracking-wider border capitalize ${statusBadgeClasses}`}
                      >
                        {fulfillment}
                      </span>
                    </td>

                    {/* Row Action Menu */}
                    <td className="px-5 py-4 text-right whitespace-nowrap relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(activeMenuId === order._id ? null : order._id);
                        }}
                        className="p-1.5 text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 rounded-full transition cursor-pointer"
                        title="Actions"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {/* Dropdown Menu */}
                      {activeMenuId === order._id && (
                        <div
                          className="absolute right-5 mt-1 w-44 bg-white rounded-md shadow-xl border border-neutral-200 py-1.5 z-30 text-left animate-fadeIn"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => {
                              onSelectOrder(order);
                              setActiveMenuId(null);
                            }}
                            className="w-full px-3.5 py-2 text-xs text-neutral-700 hover:bg-neutral-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-neutral-500" />
                            <span>View Details</span>
                          </button>
                          <button
                            onClick={(e) => handleCopyId(e, orderNum)}
                            className="w-full px-3.5 py-2 text-xs text-neutral-700 hover:bg-neutral-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-neutral-500" />
                            <span>Copy ID</span>
                          </button>
                          {!statusIsFinal && (<>
                          <div className="border-t border-neutral-200 my-1"></div>
                          {fs !== 'Shipped' && (
                          <button
                            onClick={(e) => handleQuickStatus(e, order._id, 'Shipped')}
                            className="w-full px-3.5 py-1.5 text-xs text-status-info hover:bg-status-info-bg flex items-center gap-2 cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Mark as Shipped</span>
                          </button>
                          )}
                          <button
                            onClick={(e) => handleQuickStatus(e, order._id, 'Delivered')}
                            className="w-full px-3.5 py-1.5 text-xs text-status-success hover:bg-status-success-bg flex items-center gap-2 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Mark as Delivered</span>
                          </button>
                          </>)}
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
      <div className="p-4 border-t border-neutral-200 bg-neutral-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500">
        <div>
          Showing{' '}
          <strong className="text-neutral-950">
            {totalItems > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0}
          </strong>{' '}
          to{' '}
          <strong className="text-neutral-950">
            {Math.min(currentPage * rowsPerPage, totalItems)}
          </strong>{' '}
          of <strong className="text-neutral-950">{totalItems}</strong> entries
        </div>

        <div className="flex items-center gap-2">
          <select
            value={rowsPerPage}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
              setRowsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="text-xs px-2.5 py-1 bg-white border border-neutral-200 rounded-md outline-none"
          >
            <option value={5}>5 per page</option>
            <option value={10}>10 per page</option>
            <option value={20}>20 per page</option>
          </select>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="p-1.5 border border-neutral-200 rounded-md bg-white hover:bg-neutral-50 disabled:opacity-40 cursor-pointer transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-medium text-neutral-950">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage >= totalPages}
              className="p-1.5 border border-neutral-200 rounded-md bg-white hover:bg-neutral-50 disabled:opacity-40 cursor-pointer transition"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
