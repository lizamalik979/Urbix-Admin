"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import { toast } from "react-toastify";
import {
  AlertTriangle,
  Ban,
  CalendarDays,
  Download,
  Eye,
  IndianRupee,
  MapPin,
  MessageSquareText,
  MoreHorizontal,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  Search,
  Timer,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import Link from "next/link";

import { useAdminAuth } from "../../context/AdminAuthContext";
import OrderDetailsDrawer from "../../components/dashboard/OrderDetailsDrawer";
import { Avatar, Badge, Button, ConfirmDialog, CopyButton, EmptyState, KpiCard, LineTabs, PageHeader, Pagination } from "../../components/ui";
import type { ApiError, ApiPagination } from "../../types";
import type {
  FulfillmentStatus,
  Order,
  OrderDashboardResponse,
  OrderDashboardStats,
  OrderListResponse,
  OrderMutationResponse,
  OrderStatusUpdateResponse,
  OrderStatusValue,
  PaymentStatus,
} from "../../types/order";
import { orderRef } from "../../lib/orderRef";
import { formatDate, formatDateTime, formatMoney, formatTime, fullName } from "../../lib/format";
import {
  FULFILLMENT_LABELS,
  FULFILLMENT_TONES,
  allowedNextStatuses,
  deleteBlockReason,
  fulfillmentOf,
  latestPayment,
  orderPaymentState,
  statusHint,
  unitCount,
} from "../../lib/orderRules";
import { paymentMethodLabel } from "../../lib/razorpay";
import { downloadCsv, toCsv } from "../../lib/csv";
import { fetchAllPages } from "../../lib/fetchAllPages";

const PAGE_SIZE = 25;
const EXPORT_PAGE_SIZE = 100;
const EXPORT_MAX_PAGES = 50;

/** Saved views. Each maps to the backend's own filters (`status`, `paymentStatus`), so counts are exact. */
type ViewKey = "all" | "to_fulfil" | "packing" | "shipped" | "delivered" | "awaiting" | "cancelled";

interface View {
  key: ViewKey;
  label: string;
  params: { status?: FulfillmentStatus; paymentStatus?: PaymentStatus };
  empty: string;
}

const VIEWS: View[] = [
  { key: "all", label: "All", params: {}, empty: "No orders yet. Orders placed on the storefront appear here." },
  { key: "to_fulfil", label: "Placed", params: { status: "Placed" }, empty: "No orders are Placed: every paid order has moved on." },
  { key: "packing", label: "Processing", params: { status: "Processing" }, empty: "No orders are Processing." },
  { key: "shipped", label: "Shipped", params: { status: "Shipped" }, empty: "No orders are Shipped." },
  { key: "delivered", label: "Delivered", params: { status: "Delivered" }, empty: "No delivered orders." },
  { key: "awaiting", label: "Pending", params: { status: "Pending", paymentStatus: "Unpaid" }, empty: "No orders are Pending payment." },
  { key: "cancelled", label: "Cancelled", params: { status: "Cancelled" }, empty: "No cancelled orders." },
];

/** `YYYY-MM-DD` from a date input → ISO instant at the start / end of that local day. */
const dayBound = (day: string, end: boolean): string | undefined => {
  if (!day) return undefined;
  const d = new Date(`${day}T${end ? "23:59:59.999" : "00:00:00"}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
};

/**
 * Row actions menu, rendered into <body> with fixed positioning so the table's
 * scroll container can't clip it. Opens below the trigger, or above when there
 * isn't room, and follows the trigger on scroll / resize.
 */
function FloatingMenu({ anchor, onClose, children }: { anchor: HTMLElement; onClose: () => void; children: React.ReactNode }) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);

  useLayoutEffect(() => {
    const GAP = 8;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const h = menuRef.current?.offsetHeight ?? 0;
      const vh = window.innerHeight;
      let top = r.bottom + GAP;
      if (top + h > vh - GAP) {
        top = r.top - GAP - h >= GAP ? r.top - GAP - h : Math.max(GAP, vh - GAP - h);
      }
      setPos({ top, right: Math.max(GAP, window.innerWidth - r.right) });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        anchor.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [anchor, onClose]);

  return createPortal(
    <div
      ref={menuRef}
      data-dropdown-container
      role="menu"
      style={{ position: "fixed", top: pos?.top ?? 0, right: pos?.right ?? 0, visibility: pos ? "visible" : "hidden" }}
      className="w-64 bg-surface text-ink rounded-xl shadow-luxury-lg border border-border p-1.5 z-40 text-left animate-fadeIn whitespace-normal"
    >
      {children}
    </div>,
    document.body,
  );
}

export default function Orders() {
  const { token, backendUrl, currency } = useAdminAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<ApiPagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState<Partial<Record<ViewKey, number>>>({});
  const [stats, setStats] = useState<OrderDashboardStats | null>(null);

  // Filters (all applied by the server)
  const [view, setView] = useState<ViewKey>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [fromDay, setFromDay] = useState("");
  const [toDay, setToDay] = useState("");
  const [page, setPage] = useState(1);

  // Row actions
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [orderToCancel, setOrderToCancel] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Deep link from the transactions ledger: /orders?search=order_…&open=1. Nothing is fetched until
  // the link has been read, so the first request already carries its search.
  const openFromLink = useRef(false);
  const [linkRead, setLinkRead] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("search")?.trim();
    if (q) {
      setSearchTerm(q);
      setDebouncedSearch(q);
      openFromLink.current = params.get("open") === "1";
    }
    setLinkRead(true);
  }, []);

  // Only the newest request may update the page: an older response arriving late is dropped
  const listRequest = useRef(0);
  const countsRequest = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // Any filter change starts again from page 1
  useEffect(() => {
    setPage(1);
  }, [view, debouncedSearch, fromDay, toDay]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!(e.target as Element).closest("[data-dropdown-container]")) setActiveMenuId(null);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const dateParams = useMemo(
    () => ({
      ...(dayBound(fromDay, false) && { from: dayBound(fromDay, false) }),
      ...(dayBound(toDay, true) && { to: dayBound(toDay, true) }),
    }),
    [fromDay, toDay],
  );

  const listParams = useCallback(
    (extra: Record<string, unknown> = {}) => ({
      ...VIEWS.find((v) => v.key === view)!.params,
      ...dateParams,
      ...(debouncedSearch && { search: debouncedSearch }),
      ...extra,
    }),
    [view, dateParams, debouncedSearch],
  );

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!token || !linkRead) return;
      const requestId = ++listRequest.current;
      if (!silent) setLoading(true);
      try {
        const res = await axios.get<OrderListResponse>(`${backendUrl}/api/v1/order/list`, {
          headers: { token },
          params: listParams({ page, limit: PAGE_SIZE }),
        });
        if (requestId !== listRequest.current) return;
        if (!res.data.success) {
          toast.error(res.data.message || "Failed to load orders");
          return;
        }
        const list = res.data.data || [];
        setOrders(list);
        setPagination(res.data.pagination || null);
        // Keep an open drawer in step with the fresh record (payments change on cancel)
        setSelectedOrder((prev) => (prev ? list.find((o) => o._id === prev._id) || prev : prev));
        if (openFromLink.current) {
          openFromLink.current = false;
          if (list.length === 1) setSelectedOrder(list[0]);
        }
      } catch (err) {
        if (requestId !== listRequest.current) return;
        const error = err as ApiError;
        toast.error(error.response?.data?.message || error.message || "Failed to load orders");
      } finally {
        if (requestId === listRequest.current) setLoading(false);
      }
    },
    [backendUrl, token, linkRead, page, listParams],
  );

  /** Exact counts per view (and the revenue figure), for the tabs and KPI cards. */
  const fetchCounts = useCallback(async () => {
    if (!token) return;
    const requestId = ++countsRequest.current;
    const headers = { token };
    const [viewTotals, dashboard] = await Promise.all([
      Promise.all(
        VIEWS.map((v) =>
          axios
            .get<OrderListResponse>(`${backendUrl}/api/v1/order/list`, {
              headers,
              params: { ...v.params, ...dateParams, page: 1, limit: 1 },
            })
            .then((r) => [v.key, r.data.pagination?.total ?? 0] as const)
            .catch(() => [v.key, undefined] as const),
        ),
      ),
      axios
        .get<OrderDashboardResponse>(`${backendUrl}/api/v1/order/dashboard`, { headers })
        .then((r) => r.data.data || null)
        .catch(() => null),
    ]);
    if (requestId !== countsRequest.current) return;
    setCounts(Object.fromEntries(viewTotals.filter(([, n]) => n !== undefined)));
    setStats(dashboard);
  }, [backendUrl, token, dateParams]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    fetchCounts();
  }, [fetchCounts]);

  const refreshAll = useCallback(() => {
    fetchOrders(true);
    fetchCounts();
  }, [fetchOrders, fetchCounts]);

  /** Returns true when saved (and toasts), false when rejected (and toasts). */
  const updateStatus = async (orderId: string, status: OrderStatusValue, reason?: string): Promise<boolean> => {
    try {
      const res = await axios.post<OrderStatusUpdateResponse>(
        `${backendUrl}/api/v1/order/status`,
        { orderId, status, ...(reason && { reason }) },
        { headers: { token } },
      );
      if (!res.data.success) {
        toast.error(res.data.message || "Failed to update status");
        return false;
      }
      // The response isn't populated: keep our items / payments and take everything else
      const fields: Partial<Order> = { ...(res.data.data || {}) };
      delete fields.items;
      delete fields.payments;
      const merge = (o: Order): Order => (o._id === orderId ? { ...o, ...fields } : o);
      setOrders((prev) => prev.map(merge));
      setSelectedOrder((prev) => (prev ? merge(prev) : prev));
      const next = fulfillmentOf({ fulfillmentStatus: fields.fulfillmentStatus || status });
      toast.success(next === "Cancelled" ? "Order cancelled" : `Order status updated to ${FULFILLMENT_LABELS[next]}`);
      refreshAll();
      return true;
    } catch (err) {
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || "Failed to update status");
      return false;
    }
  };

  const confirmCancel = async () => {
    // The backend requires a reason to cancel
    if (!orderToCancel || !cancelReason.trim()) return;
    setCancelLoading(true);
    const ok = await updateStatus(orderToCancel._id, "Cancelled", cancelReason.trim());
    setCancelLoading(false);
    if (ok) {
      setOrderToCancel(null);
      setCancelReason("");
    }
  };

  const confirmDelete = async () => {
    if (!orderToDelete) return;
    setDeleteLoading(true);
    try {
      const res = await axios.post<OrderMutationResponse>(
        `${backendUrl}/api/v1/order/delete`,
        { orderId: orderToDelete._id },
        { headers: { token } },
      );
      if (res.data.success) {
        toast.success("Order deleted");
        if (selectedOrder?._id === orderToDelete._id) setSelectedOrder(null);
        setOrderToDelete(null);
        refreshAll();
      } else {
        toast.error(res.data.message || "Failed to delete order");
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || "Failed to delete order");
    } finally {
      setDeleteLoading(false);
    }
  };

  /** Every order matching the current filters, page by page, as CSV. */
  const exportCsv = async () => {
    setExporting(true);
    try {
      const { items: all, truncated, total } = await fetchAllPages(async (p) => {
        const res = await axios.get<OrderListResponse>(`${backendUrl}/api/v1/order/list`, {
          headers: { token },
          params: listParams({ page: p, limit: EXPORT_PAGE_SIZE }),
        });
        return { success: res.data.success, message: res.data.message, items: res.data.data || [], pagination: res.data.pagination };
      }, EXPORT_MAX_PAGES);
      const header = [
        "Order reference", "Order ID", "Placed", "Customer", "Email", "Phone", "Street", "City", "State", "PIN code", "Country",
        "Items", "Units", "Subtotal", "Delivery", "Discount", "Total", "Payment status", "Payment method", "Razorpay payment ID",
        "Fulfillment", "Delivered at", "Cancelled at", "Cancellation reason", "Customer note", "Refund required",
      ];
      const rows = all.map((o) => {
        const a = o.shippingAddress || o.address || {};
        const p = latestPayment(o);
        return [
          orderRef(o), o._id, formatDateTime(o.createdAt, ""), fullName(a), a.email, a.phone, a.street, a.city, a.state, a.zipcode, a.country,
          (o.items || []).map((i) => `${i.name || "Product"}${i.size ? ` (${i.size})` : ""} x${i.quantity || 1}`).join("; "),
          unitCount(o), o.subTotal, o.shippingCost, o.discountAmount, o.grandTotal ?? o.amount, o.paymentStatus,
          paymentMethodLabel(p?.paymentMethod, ""), p?.razorpayPaymentId, FULFILLMENT_LABELS[fulfillmentOf(o)],
          formatDateTime(o.deliveredAt, ""), formatDateTime(o.cancelledAt, ""), o.cancellationReason, o.notes, o.requiresRefund ? "Yes" : "",
        ];
      });
      downloadCsv(`orders_${new Date().toISOString().slice(0, 10)}.csv`, toCsv(header, rows));
      if (truncated) {
        toast.warning(
          `Exported only the first ${all.length} of ${total ?? "more"} orders (the export limit). Narrow the dates or filters to export the rest.`,
          { autoClose: false },
        );
      } else {
        toast.success(`Exported ${all.length} ${all.length === 1 ? "order" : "orders"}`);
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(`Export failed: ${error.response?.data?.message || error.message || "unknown error"}. No file was saved.`);
    } finally {
      setExporting(false);
    }
  };

  const activeView = VIEWS.find((v) => v.key === view)!;
  const filtersActive = view !== "all" || !!debouncedSearch || !!fromDay || !!toDay;
  const resetFilters = () => {
    setView("all");
    setSearchTerm("");
    setFromDay("");
    setToDay("");
  };

  const plural = (n: number | undefined, word: string) => `${n ?? 0} ${word}${n === 1 ? "" : "s"}`;
  const resultCount = pagination?.total ?? orders.length;

  return (
    <div className="w-full max-w-full min-w-0 space-y-6 pb-12">
      <PageHeader
        title="Orders"
        subtitle="Track every checkout from payment to delivery."
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Orders" }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="md" onClick={exportCsv} loading={exporting} icon={<Download className="w-4 h-4" />}>
              Export
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={refreshAll}
              disabled={loading}
              icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* Headline figures: exact server counts. The work queues filter the list. */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          label="Revenue collected"
          value={formatMoney(stats?.totalRevenue, currency, 0)}
          note={`From ${plural(stats?.totalOrders, "order")}, all time`}
          icon={<IndianRupee className="w-5 h-5" />}
          tone="success"
          title="Paid orders, plus delivered cash-on-delivery orders"
        />
        <KpiCard
          label="Placed"
          value={counts.to_fulfil ?? "—"}
          note="Paid, not yet Processing"
          icon={<PackageCheck className="w-5 h-5" />}
          tone="primary"
          onClick={() => setView(view === "to_fulfil" ? "all" : "to_fulfil")}
          active={view === "to_fulfil"}
        />
        <KpiCard
          label="Shipped"
          value={counts.shipped ?? "—"}
          note="Not yet Delivered"
          icon={<Truck className="w-5 h-5" />}
          tone="info"
          onClick={() => setView(view === "shipped" ? "all" : "shipped")}
          active={view === "shipped"}
        />
        <KpiCard
          label="Pending"
          value={counts.awaiting ?? "—"}
          note="Checkouts awaiting payment"
          icon={<Timer className="w-5 h-5" />}
          tone="warning"
          onClick={() => setView(view === "awaiting" ? "all" : "awaiting")}
          active={view === "awaiting"}
        />
      </div>

      {/* One panel: views, filters, table, pager */}
      <section className="panel" aria-label="Orders">
        <LineTabs
          ariaLabel="Order views"
          value={view}
          onChange={setView}
          items={VIEWS.map((v) => ({ value: v.key, label: v.label, count: counts[v.key] }))}
        />

        <div className="toolbar">
          <div className="search-field">
            <Search />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by order ID, email or phone"
              className="form-input"
              aria-label="Search orders"
            />
          </div>
          <div className="date-range" role="group" aria-label="Placed between">
            <CalendarDays className="w-[18px] h-[18px] text-ink-faint shrink-0" aria-hidden="true" />
            <input type="date" value={fromDay} max={toDay || undefined} onChange={(e) => setFromDay(e.target.value)} aria-label="From date" />
            <span className="text-ink-faint">–</span>
            <input type="date" value={toDay} min={fromDay || undefined} onChange={(e) => setToDay(e.target.value)} aria-label="To date" />
          </div>
          {filtersActive && (
            <Button variant="ghost" size="md" onClick={resetFilters} icon={<X className="w-4 h-4" />}>
              Clear
            </Button>
          )}
        </div>

        <div className="toolbar-meta">
          <span>
            <strong className="font-semibold text-ink tabular-nums">{plural(resultCount, "order")}</strong>
            {view !== "all" && <> · {activeView.label}</>}
            {(fromDay || toDay) && " · selected dates"}
          </span>
          {debouncedSearch && (
            <span className="text-[13px]">Matches the full order ID, an ORD- number prefix, or the exact email / phone used at checkout.</span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="data-table table-stack">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th className="hidden 2xl:table-cell">Items</th>
                <th className="text-right!">Total</th>
                <th>Payment</th>
                <th>Fulfilment</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && orders.length === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} aria-hidden="true">
                    <td colSpan={7}>
                      <div className="h-11 rounded-lg bg-canvas-muted animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10">
                    <EmptyState
                      title={filtersActive ? "No orders match" : "No orders yet"}
                      description={debouncedSearch ? "Check the order ID, or search by the exact email or phone the customer used." : activeView.empty}
                      actionLabel={filtersActive ? "Clear filters" : undefined}
                      onAction={filtersActive ? resetFilters : undefined}
                    />
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const a = order.shippingAddress || order.address || {};
                  const name = fullName(a) || "Customer";
                  const items = order.items || [];
                  const units = unitCount(order);
                  const current = fulfillmentOf(order);
                  const payState = orderPaymentState(order);
                  const payment = latestPayment(order);
                  const canChangeStatus = allowedNextStatuses(order).some((s) => s !== "Cancelled");
                  const canCancel = allowedNextStatuses(order).includes("Cancelled");
                  const deleteBlock = deleteBlockReason(order);
                  const isMenuOpen = activeMenuId === order._id;
                  const ref = orderRef(order);
                  const extraPayments = payment?.extraPaymentIds?.length || 0;
                  const failed = payment?.failedAttempts || 0;
                  const place = [a.city, a.state].filter(Boolean).join(", ");

                  return (
                    <tr key={order._id} onClick={() => setSelectedOrder(order)} className="cursor-pointer group">
                      <td data-label="Order" data-stack="title">
                        <div className="flex items-center gap-1">
                          <span className="cell-mono group-hover:text-primary transition-colors">{ref}</span>
                          <CopyButton value={ref} label="Order reference" />
                        </div>
                        <span className="cell-sub mt-0.5">
                          {formatDate(order.createdAt)} · {formatTime(order.createdAt)}
                        </span>
                      </td>

                      <td data-label="Customer">
                        <div className="flex items-center gap-3 min-w-0 max-w-[280px]">
                          <Avatar name={name} email={a.email} className="hidden md:inline-flex" />
                          <div className="min-w-0">
                            <span className="cell-main flex items-center gap-1.5">
                              <span className="truncate">{name}</span>
                              {order.notes && (
                                <span title={`Customer note: ${order.notes}`} className="text-primary shrink-0">
                                  <MessageSquareText className="w-4 h-4" aria-label="Has a customer note" />
                                </span>
                              )}
                            </span>
                            <span className="cell-sub truncate">{a.email || a.phone || "—"}</span>
                            {place && (
                              <span className="cell-sub flex items-center gap-1 truncate">
                                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">{place}{a.zipcode && ` ${a.zipcode}`}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td data-label="Items" className="hidden 2xl:table-cell">
                        <span className="cell-main truncate max-w-[200px]" title={items.map((i) => i.name).join(", ")}>
                          {items[0]?.name || "—"}
                        </span>
                        <span className="cell-sub">
                          {[items[0]?.size, plural(units, "unit"), items.length > 1 && `+${items.length - 1} more`].filter(Boolean).join(" · ")}
                        </span>
                      </td>

                      <td data-label="Total" className="md:text-right">
                        <span className="cell-money">{formatMoney(order.grandTotal ?? order.amount, currency)}</span>
                        <span className="cell-sub hidden md:block 2xl:hidden" title={items.map((i) => `${i.name} ×${i.quantity || 1}`).join(", ")}>
                          {plural(units, "unit")}
                          {items.length > 1 && ` · ${items.length} items`}
                        </span>
                      </td>

                      <td data-label="Payment">
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge variant={payState.tone} dot className="text-[13px]" title={payState.hint}>{payState.label}</Badge>
                          {order.paymentStatus === "Paid" && payment?.paymentMethod && (
                            <span className="text-[13px] text-ink-muted">{paymentMethodLabel(payment.paymentMethod)}</span>
                          )}
                          {order.paymentStatus !== "Paid" && failed > 0 && (
                            <span className="text-[13px] text-status-danger dark:text-status-danger-soft">{plural(failed, "failed attempt")}</span>
                          )}
                          {order.requiresRefund && (
                            <Badge variant="danger" className="text-[13px]" title="Paid after the order was cancelled: refund it in the Razorpay dashboard">
                              <AlertTriangle className="w-3.5 h-3.5 inline -mt-0.5" /> Refund required
                            </Badge>
                          )}
                          {extraPayments > 0 && (
                            <Badge variant="danger" className="text-[13px]" title="The customer paid more than once: refund the extra payment in Razorpay">
                              Paid {extraPayments + 1}×
                            </Badge>
                          )}
                        </div>
                      </td>

                      {/* Read-only: the status is changed in the order details (pick a status, then Save changes) */}
                      <td data-label="Fulfilment">
                        <span title={statusHint(order) || undefined}>
                          <Badge variant={FULFILLMENT_TONES[current]} dot className="text-[13px]">{FULFILLMENT_LABELS[current]}</Badge>
                        </span>
                      </td>

                      <td className="text-right" data-stack="end" onClick={(e) => e.stopPropagation()}>
                        <div className="relative inline-flex" data-dropdown-container>
                          <button
                            type="button"
                            onClick={(e) => {
                              setMenuAnchor(e.currentTarget);
                              setActiveMenuId(isMenuOpen ? null : order._id);
                            }}
                            className="btn btn-ghost btn-icon"
                            aria-label={`Actions for ${ref}`}
                            aria-expanded={isMenuOpen}
                          >
                            <MoreHorizontal className="w-5 h-5" />
                          </button>

                          {isMenuOpen && menuAnchor && (
                            <FloatingMenu anchor={menuAnchor} onClose={() => setActiveMenuId(null)}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedOrder(order);
                                  setActiveMenuId(null);
                                }}
                                className="menu-item"
                              >
                                <Eye className="w-4 h-4 text-ink-muted" /> View details
                              </button>
                              {canChangeStatus && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedOrder(order);
                                    setActiveMenuId(null);
                                  }}
                                  className="menu-item"
                                >
                                  <Truck className="w-4 h-4 text-ink-muted" /> Update status
                                </button>
                              )}
                              <Link href={`/transactions?search=${encodeURIComponent(order.razorpayOrderId || order._id)}`} className="menu-item">
                                <ReceiptText className="w-4 h-4 text-ink-muted" /> Payment record
                              </Link>
                              <div className="my-1.5 border-t border-border" />
                              <button
                                type="button"
                                disabled={!canCancel}
                                onClick={() => {
                                  setOrderToCancel(order);
                                  setActiveMenuId(null);
                                }}
                                className="menu-item text-status-warning dark:text-status-warning-soft"
                              >
                                <Ban className="w-4 h-4" /> Cancel order…
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(deleteBlock)}
                                onClick={() => {
                                  setOrderToDelete(order);
                                  setActiveMenuId(null);
                                }}
                                className="menu-item text-status-danger dark:text-status-danger-soft"
                              >
                                <Trash2 className="w-4 h-4" /> Delete order
                              </button>
                              {(deleteBlock || !canCancel) && (
                                <p className="px-3 pt-1.5 pb-2 text-[13px] text-ink-muted leading-snug">{!canCancel ? statusHint(order) : deleteBlock}</p>
                              )}
                            </FloatingMenu>
                          )}
                        </div>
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

      <OrderDetailsDrawer
        order={selectedOrder}
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        currency={currency}
        onUpdateStatus={updateStatus}
        onDelete={(o) => setOrderToDelete(o)}
      />

      <ConfirmDialog
        isOpen={Boolean(orderToCancel)}
        onClose={() => {
          setOrderToCancel(null);
          setCancelReason("");
        }}
        onConfirm={confirmCancel}
        title={`Cancel ${orderRef(orderToCancel)}?`}
        description={
          <span className="block space-y-3">
            <span className="block">
              The reserved stock goes back on sale and the customer can no longer pay for this order. This can&apos;t be undone.
            </span>
            <input
              type="text"
              value={cancelReason}
              maxLength={200}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason (required, kept on the order)"
              className="form-input"
              aria-label="Cancellation reason"
              required
            />
          </span>
        }
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        variant="warning"
        isLoading={cancelLoading}
        confirmDisabled={!cancelReason.trim()}
      />

      <ConfirmDialog
        isOpen={Boolean(orderToDelete)}
        onClose={() => setOrderToDelete(null)}
        onConfirm={confirmDelete}
        title={`Delete ${orderRef(orderToDelete)}?`}
        description="The order and its payment record are removed permanently, and any stock it still holds goes back on sale. Only orders where no money was paid can be deleted."
        confirmLabel="Delete order"
        variant="danger"
        isLoading={deleteLoading}
      />
    </div>
  );
}
