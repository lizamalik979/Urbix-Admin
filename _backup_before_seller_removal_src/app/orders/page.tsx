'use client';

import React, { useEffect, useState, useCallback, useMemo } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useAdminAuth } from "../../context/AdminAuthContext";
import {
  Button,
  Badge,
  Input,
  Select,
  EmptyState,
  ConfirmDialog,
  PageHeader,
  Pagination,
} from "../../components/ui";
import OrderDetailsDrawer from "../../components/dashboard/OrderDetailsDrawer";
import {
  Search,
  RefreshCw,
  Copy,
  Check,
  Eye,
  Trash2,
  MoreVertical,
  SlidersHorizontal,
  Package,
  Calendar,
  CreditCard,
  Truck,
  ShoppingBag,
  Clock,
  ArrowUpDown,
  Filter,
} from "lucide-react";
import type { ApiError, ApiPagination } from "../../types";
import type { BadgeVariant } from "../../components/ui/Badge";
import type {
  FulfillmentStatus,
  ImageSource,
  Order,
  OrderItem,
  OrderListResponse,
  OrderMutationResponse,
  OrderStatusUpdateResponse,
  OrderStatusValue,
} from "../../types/order";

/** The bits of a change event statusHandler reads; the drawer calls it with a hand-built object. */
interface StatusChangeEventLike {
  target: { value: string };
  stopPropagation: () => void;
}

const getImageSrc = (img: ImageSource | undefined) => (typeof img === "object" && !Array.isArray(img) && img?.src ? img.src : img);

/** Category of a populated `productId` (an id string has none). */
const productRefCategory = (productId: OrderItem["productId"]): string | undefined =>
  typeof productId === "object" ? productId?.category : undefined;

// Category normalization
const normalizeCategory = (category: string | undefined, itemName = ""): string => {
  if (!category || category === "undefined" || category === "null") {
    const name = (itemName || "").toLowerCase();
    if (
      name.includes("tshirt") ||
      name.includes("shirt") ||
      name.includes("pant") ||
      name.includes("jacket") ||
      name.includes("dress") ||
      name.includes("hoodie") ||
      name.includes("cotton")
    ) {
      return "Fashion & Apparel";
    }
    return "General";
  }

  const trimmed = category.trim();
  if (trimmed === "Men" || trimmed === "Women" || trimmed === "Kids") {
    return "Fashion & Apparel";
  }
  return trimmed;
};

// Fulfillment statuses as stored by the API, with the labels shown in the panel
const STATUS_OPTIONS: FulfillmentStatus[] = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];
const STATUS_LABELS: Record<string, string> = {
  Pending: "Order Placed",
  Processing: "Packing",
  Shipped: "Shipped",
  Delivered: "Delivered",
  Cancelled: "Cancelled",
};
// Legacy labels some older records / clients still use
const LEGACY_TO_STATUS: Record<string, OrderStatusValue> = { "Order Placed": "Pending", Packing: "Processing", "Out for delivery": "Shipped" };
const normalizeStatus = (status: OrderStatusValue | undefined): OrderStatusValue => LEGACY_TO_STATUS[status ?? ""] || status || "Pending";

// Mirrors the backend's allowed transitions (Delivered and Cancelled are final)
const TRANSITIONS: Record<string, FulfillmentStatus[]> = {
  Pending: ["Processing", "Shipped", "Delivered", "Cancelled"],
  Processing: ["Pending", "Shipped", "Delivered", "Cancelled"],
  Shipped: ["Processing", "Delivered", "Cancelled"],
  Delivered: [],
  Cancelled: [],
};
const PAID_STATUSES: string[] = ["Paid", "Partially_Refunded"];
const PAGE_SIZE = 50;

const getPaymentBadge = (order: Order): { label: string; tone: BadgeVariant } => {
  const ps = order.paymentStatus || (order.payment === true ? "Paid" : "Unpaid");
  switch (ps) {
    case "Paid":
      return { label: "Paid", tone: "success" };
    case "Partially_Refunded":
      return { label: "Partially refunded", tone: "info" };
    case "Refunded":
      return { label: "Refunded", tone: "neutral" };
    default:
      return { label: "Pending", tone: "warning" };
  }
};

export default function Orders() {
  const { token, backendUrl, currency } = useAdminAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Density & View Controls
  const [density, setDensity] = useState<"default" | "compact">("default"); // 'default' | 'compact'
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Modals & Drawers
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Filter & Sort State
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState<"ALL" | FulfillmentStatus>("ALL");
  const [sortBy, setSortBy] = useState("newest");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<ApiPagination | null>(null);

  // Search runs on the server (order number, email, phone or order id); debounce typing
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // Any server-side filter change starts again from page 1
  useEffect(() => {
    setPage(1);
  }, [selectedStatus, debouncedSearch]);

  // Close 3-dot dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as Element).closest('[data-dropdown-container]')) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Fetch all orders from backend
  const fetchAllOrders = useCallback(async () => {
    if (!token) return;

    try {
      setLoading(true);
      const res = await axios.get<OrderListResponse>(`${backendUrl}/api/v1/order/list`, {
        headers: { token },
        params: {
          page,
          limit: PAGE_SIZE,
          ...(selectedStatus !== "ALL" && { status: selectedStatus }),
          ...(debouncedSearch && { search: debouncedSearch }),
        },
      });
      if (res.data.success) {
        setOrders(res.data.data || []);
        setPagination(res.data.pagination || null);
      } else {
        toast.error(res.data.message || "Failed to load orders");
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to load orders",
      );
    } finally {
      setLoading(false);
    }
  }, [backendUrl, token, page, selectedStatus, debouncedSearch]);

  useEffect(() => {
    fetchAllOrders();
  }, [fetchAllOrders]);

  const statusHandler = async (e: StatusChangeEventLike, orderId: string): Promise<boolean> => {
    e.stopPropagation();
    const newStatus = e.target.value;
    let result = false;
    try {
      setStatusUpdatingId(orderId);
      const res = await axios.post<OrderStatusUpdateResponse>(
        `${backendUrl}/api/v1/order/status`,
        { orderId, status: newStatus },
        { headers: { token } },
      );
      if (res.data.success) {
        const updated = res.data.data || {};
        const nextStatus = normalizeStatus(updated.fulfillmentStatus || newStatus);
        const patch: Partial<Order> = {
          status: nextStatus,
          fulfillmentStatus: nextStatus,
          ...(updated.paymentStatus && { paymentStatus: updated.paymentStatus, payment: updated.paymentStatus === "Paid" }),
        };
        toast.success(`Order status updated to ${STATUS_LABELS[nextStatus] || nextStatus}`);
        result = true;
        setOrders((prev) => prev.map((o) => (o._id === orderId ? { ...o, ...patch } : o)));
        if (selectedOrder?._id === orderId) {
          // prev is the selected order checked just above; the assertion keeps the JS spread as-is
          setSelectedOrder((prev) => ({ ...prev, ...patch }) as Order);
        }
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to update status",
      );
    } finally {
      setStatusUpdatingId(null);
    }
    return result;
  };

  const confirmDeleteOrder = async () => {
    if (!orderToDelete) return;
    try {
      setDeleteLoading(true);
      const res = await axios.post<OrderMutationResponse>(
        `${backendUrl}/api/v1/order/delete`,
        { orderId: orderToDelete._id },
        { headers: { token } },
      );
      if (res.data.success) {
        toast.success("Order deleted successfully");
        setOrders((prev) => prev.filter((o) => o._id !== orderToDelete._id));
        setOrderToDelete(null);
        if (selectedOrder?._id === orderToDelete._id) {
          setIsDrawerOpen(false);
          setSelectedOrder(null);
        }
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to delete order",
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const copyOrderId = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (!id) return;
    const formatted = `#ORD-${id.slice(-6).toUpperCase()}`;
    navigator.clipboard.writeText(formatted);
    setCopiedId(id);
    toast.info(`Copied ${formatted} to clipboard`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Dynamic Category Extraction & Order Counts
  const { categoryCounts, availableCategories } = useMemo(() => {
    const counts: Record<string, number> = { ALL: orders.length };
    const allCatsSet = new Set<string>();

    orders.forEach((order) => {
      const orderCategories = new Set<string>();
      (order.items || []).forEach((item) => {
        const cat = normalizeCategory(item.category || productRefCategory(item.productId), item.name);
        orderCategories.add(cat);
        allCatsSet.add(cat);
      });

      if (orderCategories.size === 0) {
        orderCategories.add("General");
        allCatsSet.add("General");
      }

      orderCategories.forEach((cat) => {
        counts[cat] = (counts[cat] || 0) + 1;
      });
    });

    const sortedCats = Array.from(allCatsSet).sort((a, b) => a.localeCompare(b));
    return { categoryCounts: counts, availableCategories: sortedCats };
  }, [orders]);

  // Counts come from the server for the active status filter (other statuses aren't loaded)
  const statusCounts = useMemo(
    (): Record<string, number> => ({ [selectedStatus]: pagination?.total ?? orders.length }),
    [selectedStatus, pagination, orders.length],
  );

  // Filter & Sort Logic
  const filteredAndSortedOrders = useMemo(() => {
    let result = [...orders];

    // 1. Category Filter
    if (selectedCategory !== "ALL") {
      result = result.filter((order) => {
        const items = order.items || [];
        if (items.length === 0 && selectedCategory === "General") return true;
        return items.some((item) => {
          const cat = normalizeCategory(item.category || productRefCategory(item.productId), item.name);
          return cat === selectedCategory;
        });
      });
    }

    // Status and search filters are applied by the server (see fetchAllOrders)

    // 4. Sorting
    result.sort((a, b) => {
      const dateA = new Date(a.date || a.createdAt || 0).getTime();
      const dateB = new Date(b.date || b.createdAt || 0).getTime();
      const amountA = Number(a.amount) || 0;
      const amountB = Number(b.amount) || 0;
      const itemsCountA = (a.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);
      const itemsCountB = (b.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);
      const nameA = `${a.address?.firstName || ""} ${a.address?.lastName || ""}`.trim().toLowerCase();
      const nameB = `${b.address?.firstName || ""} ${b.address?.lastName || ""}`.trim().toLowerCase();

      switch (sortBy) {
        case "oldest":
          return dateA - dateB;
        case "amount-high":
          return amountB - amountA;
        case "amount-low":
          return amountA - amountB;
        case "items-high":
          return itemsCountB - itemsCountA;
        case "items-low":
          return itemsCountA - itemsCountB;
        case "customer-asc":
          return nameA.localeCompare(nameB);
        case "customer-desc":
          return nameB.localeCompare(nameA);
        case "newest":
        default:
          return dateB - dateA;
      }
    });

    return result;
  }, [orders, selectedCategory, sortBy]);

  // Summary Metrics of Currently Filtered Set
  const summaryMetrics = useMemo(() => {
    const totalRev = filteredAndSortedOrders.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
    const pendingCount = filteredAndSortedOrders.filter((o) =>
      ["Pending", "Processing"].includes(normalizeStatus(o.status)),
    ).length;
    const deliveredCount = filteredAndSortedOrders.filter(
      (o) => normalizeStatus(o.status) === "Delivered",
    ).length;
    const avgAOV = filteredAndSortedOrders.length > 0 ? totalRev / filteredAndSortedOrders.length : 0;

    return { totalRev, pendingCount, deliveredCount, avgAOV };
  }, [filteredAndSortedOrders]);

  const clearAllFilters = () => {
    setSelectedCategory("ALL");
    setSelectedStatus("ALL");
    setSearchTerm("");
    setSortBy("newest");
  };

  const isFilterActive =
    selectedCategory !== "ALL" ||
    selectedStatus !== "ALL" ||
    searchTerm.trim() !== "" ||
    sortBy !== "newest";

  const getFulfillmentBadge = (rawStatus: OrderStatusValue = "Pending") => {
    const status = STATUS_LABELS[normalizeStatus(rawStatus)] || rawStatus;
    switch (status) {
      case "Delivered":
        return <Badge variant="success" dot>Delivered</Badge>;
      case "Shipped":
      case "Out for delivery":
        return <Badge variant="info" dot>{status}</Badge>;
      case "Packing":
        return <Badge variant="warning" dot>Packing</Badge>;
      case "Cancelled":
        return <Badge variant="danger" dot>Cancelled</Badge>;
      case "Order Placed":
      default:
        return <Badge variant="accent" dot>{status || "Order Placed"}</Badge>;
    }
  };

  const paddingClass = density === "compact" ? "py-2.5 px-3 text-xs" : "py-3.5 px-4 text-xs sm:text-sm";
  const headerPaddingClass = density === "compact" ? "py-2 px-3 text-xs" : "py-3 px-4 text-xs";

  return (
    <div className="w-full max-w-full min-w-0 space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Orders & Fulfillment"
        subtitle="Review real-time client purchases, update dispatch lifecycle, and manage fulfillment operations."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Orders" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchAllOrders}
            disabled={loading}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />}
          >
            {loading ? "Syncing..." : "Refresh"}
          </Button>
        }
      />

      {/* KPI Highlights Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-neutral-950 p-4 rounded-xl border border-neutral-200 dark:border-neutral-850 shadow-2xs">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 text-xs">
            <span>Total Orders</span>
            <ShoppingBag className="w-4 h-4 text-primary" />
          </div>
          <p className="font-serif text-xl sm:text-2xl font-normal text-neutral-950 dark:text-neutral-50 mt-1.5">
            {pagination?.total ?? orders.length}
          </p>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
            {selectedStatus === "ALL" && !debouncedSearch ? "All ledger entries" : "Matching current filters"}
          </span>
        </div>

        <div className="bg-white dark:bg-neutral-950 p-4 rounded-xl border border-neutral-200 dark:border-neutral-850 shadow-2xs">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 text-xs">
            <span>Pending Dispatch</span>
            <Clock className="w-4 h-4 text-status-warning" />
          </div>
          <p className="font-serif text-xl sm:text-2xl font-normal text-status-warning mt-1.5">
            {summaryMetrics.pendingCount}
          </p>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Awaiting fulfillment (this page)</span>
        </div>

        <div className="bg-white dark:bg-neutral-950 p-4 rounded-xl border border-neutral-200 dark:border-neutral-850 shadow-2xs">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 text-xs">
            <span>Delivered</span>
            <Truck className="w-4 h-4 text-status-success" />
          </div>
          <p className="font-serif text-xl sm:text-2xl font-normal text-status-success mt-1.5">
            {summaryMetrics.deliveredCount}
          </p>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Successfully received (this page)</span>
        </div>

        <div className="bg-white dark:bg-neutral-950 p-4 rounded-xl border border-neutral-200 dark:border-neutral-850 shadow-2xs">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 text-xs">
            <span>Filtered Volume</span>
            <CreditCard className="w-4 h-4 text-primary" />
          </div>
          <p className="font-serif text-xl sm:text-2xl font-normal text-neutral-950 dark:text-neutral-50 mt-1.5">
            {currency}{summaryMetrics.totalRev.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Avg {currency}{summaryMetrics.avgAOV.toFixed(0)} / order</span>
        </div>
      </div>

      {/* Status Filter Chips Bar */}
      <div className="bg-white dark:bg-neutral-950 p-3 rounded-xl border border-neutral-200 dark:border-neutral-850 shadow-2xs flex items-center justify-between gap-3 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSelectedStatus("ALL")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              selectedStatus === "ALL"
                ? "bg-neutral-950 text-white dark:bg-neutral-50 dark:text-neutral-950 shadow-xs"
                : "bg-neutral-50 dark:bg-neutral-975 text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-50 border border-neutral-200 dark:border-neutral-850"
            }`}
          >
            <span>All Statuses</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${selectedStatus === "ALL" ? "bg-white/20 dark:bg-black/20" : "bg-neutral-200 dark:bg-neutral-850"}`}>
              {selectedStatus === "ALL" ? statusCounts.ALL ?? 0 : "·"}
            </span>
          </button>

          {STATUS_OPTIONS.map((status) => {
            const isSelected = selectedStatus === status;
            const count = isSelected ? statusCounts[status] ?? 0 : null;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setSelectedStatus(status)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  isSelected
                    ? "bg-neutral-950 text-white dark:bg-neutral-50 dark:text-neutral-950 shadow-xs"
                    : "bg-neutral-50 dark:bg-neutral-975 text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-50 border border-neutral-200 dark:border-neutral-850"
                }`}
              >
                <span>{STATUS_LABELS[status]}</span>
                {count !== null && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/20 dark:bg-black/20">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Density Toggle */}
        <button
          type="button"
          onClick={() => setDensity(density === "compact" ? "default" : "compact")}
          className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${
            density === "compact"
              ? "bg-neutral-950 text-white border-neutral-950 dark:bg-neutral-50 dark:text-neutral-950"
              : "bg-neutral-50 dark:bg-neutral-975 text-neutral-500 dark:text-neutral-400 border-neutral-200 dark:border-neutral-850 hover:border-primary"
          }`}
          title="Toggle compact/spacious view density"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{density === "compact" ? "Compact" : "Default"}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-neutral-950 p-4 rounded-xl border border-neutral-200 dark:border-neutral-850 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Box */}
          <div className="md:col-span-5 relative">
            <Search className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
              placeholder="Search by order number, order ID, email or phone..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-neutral-50 dark:bg-neutral-975 border border-neutral-200 dark:border-neutral-850 rounded-lg text-neutral-950 dark:text-neutral-50 placeholder-neutral-400 focus:outline-none focus:border-primary transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-neutral-50"
              >
                &times;
              </button>
            )}
          </div>

          {/* Department Filter */}
          <div className="md:col-span-4">
            <select
              value={selectedCategory}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-975 border border-neutral-200 dark:border-neutral-850 rounded-lg text-neutral-950 dark:text-neutral-50 cursor-pointer focus:outline-none focus:border-primary"
            >
              <option value="ALL">Department: All ({categoryCounts.ALL || 0})</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat} ({categoryCounts[cat] || 0})
                </option>
              ))}
            </select>
          </div>

          {/* Sort Dropdown */}
          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSortBy(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-975 border border-neutral-200 dark:border-neutral-850 rounded-lg text-neutral-950 dark:text-neutral-50 cursor-pointer focus:outline-none focus:border-primary"
            >
              <option value="newest">Sort: Date (Newest first)</option>
              <option value="oldest">Sort: Date (Oldest first)</option>
              <option value="amount-high">Sort: Amount (High to low)</option>
              <option value="amount-low">Sort: Amount (Low to high)</option>
              <option value="customer-asc">Sort: Customer (A to Z)</option>
            </select>
          </div>
        </div>

        {/* Active Filters Clear Row */}
        {isFilterActive && (
          <div className="flex items-center justify-between text-xs pt-2 border-t border-neutral-200 dark:border-neutral-850 text-neutral-500 dark:text-neutral-400">
            <div className="flex items-center gap-2">
              <span>Showing <strong>{filteredAndSortedOrders.length}</strong> of {pagination?.total ?? orders.length} orders</span>
            </div>
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-status-danger hover:underline font-medium cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {/* Orders Table */}
      <div className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-850 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-neutral-50 dark:bg-neutral-975 text-neutral-500 dark:text-neutral-400 font-medium border-b border-neutral-200 dark:border-neutral-850 sticky top-0 z-10">
              <tr>
                <th className={headerPaddingClass}>Order ID</th>
                <th className={headerPaddingClass}>Date &amp; time</th>
                <th className={headerPaddingClass}>Customer &amp; destination</th>
                <th className={headerPaddingClass}>Items</th>
                <th className={headerPaddingClass}>Amount</th>
                <th className={headerPaddingClass}>Payment</th>
                <th className={headerPaddingClass}>Fulfillment</th>
                <th className={`${headerPaddingClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-850/60 bg-white dark:bg-neutral-950">
              {loading && orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-xs text-neutral-500 dark:text-neutral-400">
                    <div className="inline-block animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mb-2" />
                    <p>Loading enterprise orders...</p>
                  </td>
                </tr>
              ) : filteredAndSortedOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <EmptyState
                      title={orders.length === 0 ? "No orders received yet" : "No orders match criteria"}
                      description={
                        orders.length === 0
                          ? "New purchases placed on the customer storefront will stream here automatically."
                          : "Try resetting your active filters or search terms."
                      }
                      actionLabel={isFilterActive ? "Reset filters" : undefined}
                      onAction={isFilterActive ? clearAllFilters : undefined}
                    />
                  </td>
                </tr>
              ) : (
                filteredAndSortedOrders.map((order) => {
                  const orderDate = new Date(order.date || order.createdAt || Date.now());
                  const formattedDate = orderDate.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });
                  const formattedTime = orderDate.toLocaleTimeString("en-US", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  const formattedId = `#ORD-${order._id?.slice(-6).toUpperCase()}`;
                  const customerName = `${order.address?.firstName || ""} ${order.address?.lastName || ""}`.trim() || "Guest Customer";
                  const destination = `${order.address?.city || ""}${order.address?.country ? `, ${order.address.country}` : ""}`;
                  const itemsCount = (order.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);
                  const paymentBadge = getPaymentBadge(order);
                  const isPaid = PAID_STATUSES.includes(order.paymentStatus ?? "") || order.payment === true;
                  const paymentMethod = order.paymentMethod || "COD";
                  const currentStatus = normalizeStatus(order.status || order.fulfillmentStatus);
                  const isFinal = (TRANSITIONS[currentStatus] || []).length === 0;
                  const sellerLocked = order.sellerCanUpdate === false;
                  const statusChoices: OrderStatusValue[] = [
                    currentStatus,
                    ...(TRANSITIONS[currentStatus] || []).filter((s) => !(s === "Cancelled" && isPaid)),
                  ];
                  const isMenuOpen = activeMenuId === order._id;

                  return (
                    <tr
                      key={order._id}
                      onClick={() => {
                        setSelectedOrder(order);
                        setIsDrawerOpen(true);
                      }}
                      className="transition-colors hover:bg-neutral-50/80 dark:hover:bg-neutral-900 cursor-pointer group"
                    >
                      {/* Order ID */}
                      <td className={paddingClass}>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-neutral-950 dark:text-neutral-50 group-hover:text-primary transition-colors">
                            {formattedId}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => copyOrderId(e, order._id)}
                            className="p-1 rounded text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-50 hover:bg-neutral-100 dark:hover:bg-neutral-850 transition-colors"
                            title="Copy Order ID"
                          >
                            {copiedId === order._id ? (
                              <Check className="w-3 h-3 text-status-success" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Date & Time */}
                      <td className={paddingClass}>
                        <div className="text-xs">
                          <span className="text-neutral-950 dark:text-neutral-50 block font-medium">
                            {formattedDate}
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {formattedTime}
                          </span>
                        </div>
                      </td>

                      {/* Customer & Location */}
                      <td className={paddingClass}>
                        <div className="min-w-0 max-w-[200px]">
                          <span className="text-xs font-medium text-neutral-950 dark:text-neutral-50 truncate block">
                            {customerName}
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate block">
                            {destination || "Standard Delivery"}
                          </span>
                        </div>
                      </td>

                      {/* Items */}
                      <td className={paddingClass}>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 dark:bg-neutral-850 text-neutral-950 dark:text-neutral-50">
                            {itemsCount} {itemsCount === 1 ? "unit" : "units"}
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 hidden md:inline truncate max-w-[130px]">
                            {order.items?.[0]?.name || "Catalog item"}
                          </span>
                        </div>
                      </td>

                      {/* Total Amount */}
                      <td className={paddingClass}>
                        <span className="font-serif text-xs sm:text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                          {currency}{Number(order.amount || 0).toLocaleString()}
                        </span>
                      </td>

                      {/* Payment Badge */}
                      <td className={paddingClass}>
                        <div className="space-y-0.5">
                          <Badge variant={paymentBadge.tone} size="sm">{paymentBadge.label}</Badge>
                          {order.requiresRefund && (
                            <Badge variant="danger" size="sm" title="Paid after the order was cancelled; refund it from Transactions">
                              Refund required
                            </Badge>
                          )}
                          <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block uppercase">
                            {paymentMethod}
                          </span>
                        </div>
                      </td>

                      {/* Fulfillment Status Select */}
                      <td className={paddingClass} onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2">
                          <select
                            value={currentStatus}
                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => statusHandler(e, order._id)}
                            disabled={statusUpdatingId === order._id || isFinal || sellerLocked}
                            title={
                              sellerLocked
                                ? "This order includes other sellers' items; only an admin can change its status"
                                : isFinal
                                  ? `${STATUS_LABELS[currentStatus]} is final`
                                  : isPaid
                                    ? "Paid orders can't be cancelled here; refund the payment from Transactions"
                                    : undefined
                            }
                            className="px-2.5 py-1 text-xs rounded-md bg-neutral-50 dark:bg-neutral-975 border border-neutral-200 dark:border-neutral-850 text-neutral-950 dark:text-neutral-50 font-medium cursor-pointer focus:outline-none focus:border-primary transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {statusChoices.map((opt) => (
                              <option key={opt} value={opt}>
                                {STATUS_LABELS[opt] || opt}
                              </option>
                            ))}
                          </select>
                          {statusUpdatingId === order._id && (
                            <div className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                          )}
                        </div>
                      </td>

                      {/* Row Actions */}
                      <td className={`${paddingClass} text-right`} onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1 relative" data-dropdown-container>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrder(order);
                              setIsDrawerOpen(true);
                            }}
                            className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-50 hover:bg-neutral-100 dark:hover:bg-neutral-850 transition-colors"
                            title="Inspect dossier"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveMenuId(isMenuOpen ? null : order._id)}
                            className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-50 hover:bg-neutral-100 dark:hover:bg-neutral-850 transition-colors"
                            title="More options"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {/* 3-Dot Dropdown Menu */}
                          {isMenuOpen && (
                            <div className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-neutral-950 rounded-lg shadow-xl border border-neutral-200 dark:border-neutral-850 py-1 z-30 text-left animate-fadeIn">
                              <button
                                type="button"
                                onClick={(e) => {
                                  copyOrderId(e, order._id);
                                  setActiveMenuId(null);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5 text-primary" />
                                <span>Copy Order ID</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedOrder(order);
                                  setIsDrawerOpen(true);
                                  setActiveMenuId(null);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5 text-neutral-500" />
                                <span>View full dossier</span>
                              </button>

                              <div className="my-1 border-t border-neutral-200 dark:border-neutral-850" />

                              {isPaid ? (
                                <p className="px-3 py-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                                  Paid orders can&apos;t be deleted. Refund the payment first.
                                </p>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOrderToDelete(order);
                                    setActiveMenuId(null);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-status-danger hover:bg-status-danger-bg dark:hover:bg-status-danger-deep transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete order</span>
                                </button>
                              )}
                            </div>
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
        <div className="px-3 border-t border-neutral-200 dark:border-neutral-850">
          <Pagination pagination={pagination} onPageChange={setPage} loading={loading} />
        </div>
      </div>

      {/* Order Details Slide-Out Drawer */}
      <OrderDetailsDrawer
        order={selectedOrder}
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedOrder(null);
        }}
        currency={currency}
        onUpdateStatus={async (orderId, status) => {
          // statusHandler shows the toasts; return its result so the drawer doesn't toast again
          return statusHandler({ target: { value: status }, stopPropagation: () => {} }, orderId);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(orderToDelete)}
        onClose={() => setOrderToDelete(null)}
        onConfirm={confirmDeleteOrder}
        title="Delete Order Record"
        description={`Are you sure you want to permanently delete order #ORD-${orderToDelete?._id?.slice(-6).toUpperCase()}? This action will remove the record from Mission Control.`}
        confirmLabel="Delete Order"
        variant="danger"
        isLoading={deleteLoading}
      />
    </div>
  );
}
