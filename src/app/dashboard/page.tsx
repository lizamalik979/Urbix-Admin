'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useAdminAuth } from '../../context/AdminAuthContext';

// Import Modular Dashboard Sections
import DashboardHeader from '../../components/dashboard/DashboardHeader';
import NeedsAttentionSection from '../../components/dashboard/NeedsAttentionSection';
import KpiCardsSection from '../../components/dashboard/KpiCardsSection';
import MainAnalyticsSection from '../../components/dashboard/MainAnalyticsSection';
import OperationalInsightsSection from '../../components/dashboard/OperationalInsightsSection';
import RecentOrdersTable from '../../components/dashboard/RecentOrdersTable';
import OrderDetailsDrawer from '../../components/dashboard/OrderDetailsDrawer';
import RestockModal from '../../components/dashboard/RestockModal';
import type { Order, OrderListResponse, OrderStatusUpdateResponse, OrderStatusValue } from '../../types/order';
import type { ProductVariant } from '../../types/product';
import type {
  ChartDataPoint,
  ChartTimeframe,
  CustomDateRange,
  CustomerInsights,
  DashboardMetrics,
  DashboardProduct,
  DashboardProductListResponse,
  DashboardStats,
  DashboardStatsResponse,
  DateRangeOption,
  OrderStatusCounts,
  PaymentBreakdown,
  ReviewListCountsResponse,
  TopProduct,
  TwoFactorStatusResponse,
} from '../../types/dashboard';
import { orderRef } from '../../lib/orderRef';
import { FULFILLMENT_LABELS, countsAsRevenue, fulfillmentOf, isCodOrder } from '../../lib/orderRules';

/** One row of the CSV export. */
type CsvRow = (string | number)[];

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const SPARKLINE_SLICES = 7;

const orderTotal = (o: Order): number => o.grandTotal || o.amount || 0;

/** % change from `prev` to `curr`, or null when there is no previous value to compare with. */
const percentChange = (curr: number, prev: number): number | null => (prev > 0 ? ((curr - prev) / prev) * 100 : null);

export default function Dashboard() {
  const { token, backendUrl, currency } = useAdminAuth();

  // Primary State
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);

  // Raw API Data
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [productsList, setProductsList] = useState<DashboardProduct[]>([]);

  // Controls & Filters
  const [dateRange, setDateRange] = useState<DateRangeOption>('today'); // 'today' | '7days' | '30days' | 'quarter' | 'custom'
  const [customDates, setCustomDates] = useState<CustomDateRange>({ start: '', end: '' });
  const [compareWithPrevious, setCompareWithPrevious] = useState(true);
  const [timeframe, setTimeframe] = useState<ChartTimeframe>('daily'); // 'daily' | 'weekly' | 'monthly'

  // Security & Moderation Attention States
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [pendingReviewsCount, setPendingReviewsCount] = useState(0);

  // Modals & Drawers
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [restockProduct, setRestockProduct] = useState<DashboardProduct | null>(null);
  const [isRestockOpen, setIsRestockOpen] = useState(false);

  // The order list is paginated (max 100 per page). The dashboard's date-range metrics need recent
  // history, so load the newest orders page by page, capped at 1,000.
  const fetchRecentOrders = useCallback(async (): Promise<Order[]> => {
    const collected: Order[] = [];
    for (let page = 1; page <= 10; page++) {
      const res = await axios.get<OrderListResponse>(`${backendUrl}/api/v1/order/list`, {
        headers: { token },
        params: { page, limit: 100 },
      });
      if (!res.data.success) break;
      collected.push(...(res.data.data || []));
      if (!res.data.pagination?.hasNextPage) break;
    }
    return collected;
  }, [backendUrl, token]);

  // 1. Fetch All Core Data in Parallel
  const fetchAllData = useCallback(async (isSilent = false): Promise<void> => {
    if (!token) return;
    if (!isSilent) setLoading(true);
    setIsRefreshing(true);

    try {
      const [statsRes, ordersRes, productsRes, securityRes, reviewsRes] = await Promise.allSettled([
        axios.post<DashboardStatsResponse>(`${backendUrl}/api/v1/order/dashboard`, {}, { headers: { token } }),
        fetchRecentOrders(),
        axios.get<DashboardProductListResponse>(`${backendUrl}/api/v1/product/list`, { headers: { token } }),
        axios.get<TwoFactorStatusResponse>(`${backendUrl}/api/v1/user/2fa/status`, { headers: { token } }),
        axios.get<ReviewListCountsResponse>(`${backendUrl}/api/v1/review/admin/list`, { headers: { token }, params: { status: 'pending' } }),
      ]);

      if (statsRes.status === 'fulfilled' && statsRes.value.data.success) {
        setStats(statsRes.value.data.data);
      }

      if (ordersRes.status === 'fulfilled') {
        setAllOrders(ordersRes.value || []);
      }

      if (productsRes.status === 'fulfilled' && productsRes.value.data.success) {
        const products = productsRes.value.data.data;
        setProductsList(Array.isArray(products) ? products : products?.products || []);
      }

      if (securityRes.status === 'fulfilled' && securityRes.value.data.success) {
        setTwoFactorEnabled(Boolean(securityRes.value.data.data?.twoFactorEnabled));
      }

      if (reviewsRes.status === 'fulfilled' && reviewsRes.value.data.success) {
        setPendingReviewsCount(reviewsRes.value.data.data?.counts?.pending || 0);
      }

      setLastSyncTime(new Date());
    } catch (err) {
      console.error('Dashboard data sync error:', err);
      toast.error('Failed to sync latest analytics data');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [backendUrl, token, fetchRecentOrders]);

  useEffect(() => {
    if (token) {
      fetchAllData();
    }
  }, [token, fetchAllData]);

  // 2. Date Filtering Calculation
  const { currentOrders, previousOrders, rangeStart, rangeEnd } = useMemo((): {
    currentOrders: Order[];
    previousOrders: Order[];
    rangeStart: number | null;
    rangeEnd: number;
  } => {
    const now = new Date();
    const startDate = new Date(now);
    let endDate = new Date(now);
    let prevStartDate: Date;
    let prevEndDate: Date;

    if (dateRange === 'custom') {
      // A custom range needs a start; without an end it runs to now. Days are read as local dates.
      const start = customDates.start ? new Date(`${customDates.start}T00:00:00`) : null;
      if (!start || Number.isNaN(start.getTime())) {
        return { currentOrders: [], previousOrders: [], rangeStart: null, rangeEnd: now.getTime() };
      }
      startDate.setTime(start.getTime());
      if (customDates.end) {
        const end = new Date(`${customDates.end}T23:59:59.999`);
        if (!Number.isNaN(end.getTime())) endDate = end;
      }
      const durationMs = endDate.getTime() - startDate.getTime();
      prevEndDate = new Date(startDate.getTime() - 1);
      prevStartDate = new Date(prevEndDate.getTime() - durationMs);
    } else if (dateRange === 'today') {
      startDate.setHours(0, 0, 0, 0);
      prevEndDate = new Date(startDate.getTime() - 1);
      prevStartDate = new Date(prevEndDate);
      prevStartDate.setHours(0, 0, 0, 0);
    } else {
      const days = dateRange === '7days' ? 7 : dateRange === '30days' ? 30 : 90;
      startDate.setDate(now.getDate() - days);
      prevEndDate = new Date(startDate.getTime() - 1);
      prevStartDate = new Date(now);
      prevStartDate.setDate(now.getDate() - days * 2);
    }

    // An order with neither field yields an Invalid Date, which no range comparison matches
    const placedAt = (o: Order) => new Date((o.createdAt || o.date) as string | number);
    const curr = allOrders.filter((o) => {
      const d = placedAt(o);
      return d >= startDate && d <= endDate;
    });
    const prev = allOrders.filter((o) => {
      const d = placedAt(o);
      return d >= prevStartDate && d <= prevEndDate;
    });

    // An empty range stays empty: the cards show zeros for it rather than other periods' orders
    return { currentOrders: curr, previousOrders: prev, rangeStart: startDate.getTime(), rangeEnd: endDate.getTime() };
  }, [allOrders, dateRange, customDates]);

  // 3. Computed KPI Metrics (revenue counts paid orders plus delivered COD orders, as the orders page does)
  const metrics = useMemo((): DashboardMetrics => {
    const revenueOrders = currentOrders.filter(countsAsRevenue);
    const prevRevenueOrders = previousOrders.filter(countsAsRevenue);

    const totalRev = revenueOrders.reduce((sum, o) => sum + orderTotal(o), 0);
    const prevRev = prevRevenueOrders.reduce((sum, o) => sum + orderTotal(o), 0);
    const revChange = percentChange(totalRev, prevRev);

    const totalOrd = currentOrders.length;
    const prevOrd = previousOrders.length;
    const ordChange = percentChange(totalOrd, prevOrd);

    const placedCount = currentOrders.filter((o) => fulfillmentOf(o) === 'Placed').length;
    const processingCount = currentOrders.filter((o) => fulfillmentOf(o) === 'Processing').length;
    const deliveredCount = currentOrders.filter((o) => fulfillmentOf(o) === 'Delivered').length;

    const aovVal = revenueOrders.length > 0 ? totalRev / revenueOrders.length : null;
    const prevAovVal = prevRevenueOrders.length > 0 ? prevRev / prevRevenueOrders.length : null;
    const aovDiff = aovVal !== null && prevAovVal !== null ? percentChange(aovVal, prevAovVal) : null;

    // Sparklines: the range split into equal slices, from real orders only
    const slices = SPARKLINE_SLICES;
    const revSpark = new Array<number>(slices).fill(0);
    const revCountSpark = new Array<number>(slices).fill(0);
    const ordSpark = new Array<number>(slices).fill(0);
    if (rangeStart !== null && rangeEnd > rangeStart) {
      const sliceMs = (rangeEnd - rangeStart) / slices;
      currentOrders.forEach((o) => {
        const t = new Date((o.createdAt || o.date) as string | number).getTime();
        const idx = Math.min(slices - 1, Math.max(0, Math.floor((t - rangeStart) / sliceMs)));
        ordSpark[idx] += 1;
        if (countsAsRevenue(o)) {
          revSpark[idx] += orderTotal(o);
          revCountSpark[idx] += 1;
        }
      });
    }
    const aovSpark = revSpark.map((rev, i) => (revCountSpark[i] > 0 ? rev / revCountSpark[i] : 0));

    // Customers: registered users from the stats endpoint, else distinct buyers in the loaded orders
    const totalRegisteredUsers = stats?.totalUsers ?? new Set(allOrders.map((o) => o.userId).filter(Boolean)).size;
    const userOrderFrequency: Record<string, number> = {};
    currentOrders.forEach((o) => {
      const u = o.userId || o.address?.email || 'guest';
      userOrderFrequency[u] = (userOrderFrequency[u] || 0) + 1;
    });

    let newCust = 0;
    let returningCust = 0;
    Object.values(userOrderFrequency).forEach((count) => {
      if (count > 1) returningCust++;
      else newCust++;
    });

    return {
      totalRevenue: totalRev,
      prevRevenue: prevRev,
      revenueChange: revChange,
      revenueSparkline: revenueOrders.length > 0 ? revSpark : [],

      totalOrders: totalOrd,
      prevOrders: prevOrd,
      ordersChange: ordChange,
      placedOrders: placedCount,
      processingOrders: processingCount,
      deliveredOrders: deliveredCount,
      ordersSparkline: totalOrd > 0 ? ordSpark : [],

      aov: aovVal,
      prevAov: prevAovVal,
      aovChange: aovDiff,
      aovSparkline: revenueOrders.length > 0 ? aovSpark : [],

      // Store visits aren't tracked, so there is nothing to compute a conversion rate from
      conversionRate: null,
      prevConversionRate: null,
      conversionChange: null,
      totalVisits: null,

      totalUsers: totalRegisteredUsers,
      newUsers: newCust,
      returningUsers: returningCust,
    };
  }, [currentOrders, previousOrders, rangeStart, rangeEnd, stats, allOrders]);

  // 4. Dual-Axis Chart Data Construction (revenue = collected revenue; orders = every order placed)
  const chartData = useMemo((): ChartDataPoint[] => {
    if (stats?.monthlySales?.length && timeframe === 'monthly') {
      // Latest months, oldest first; fewer than six when the store is new
      return [...stats.monthlySales].sort((a, b) => String(a._id).localeCompare(String(b._id))).map((m) => ({
        label: m._id,
        revenue: m.revenue || 0,
        orders: m.orders || 0,
      }));
    }

    const buckets: Record<string, ChartDataPoint> = {};
    const bucketCount = timeframe === 'daily' ? 7 : timeframe === 'weekly' ? 4 : 6;
    const dayKey = (d: Date) => d.toLocaleDateString([], { weekday: 'short', month: 'numeric', day: 'numeric' });
    const monthKey = (d: Date) => d.toLocaleDateString([], { month: 'short' });
    const weekKey = (weeksAgo: number) => `Wk ${bucketCount - weeksAgo}`;

    // Oldest bucket first; the last bucket is the current day / week / month
    for (let i = bucketCount - 1; i >= 0; i--) {
      const d = new Date();
      let key: string;
      if (timeframe === 'daily') {
        d.setDate(d.getDate() - i);
        key = dayKey(d);
      } else if (timeframe === 'weekly') {
        key = weekKey(i);
      } else {
        d.setDate(1);
        d.setMonth(d.getMonth() - i);
        key = monthKey(d);
      }
      buckets[key] = { label: key, revenue: 0, orders: 0 };
    }

    const now = Date.now();
    currentOrders.forEach((o) => {
      const d = new Date((o.createdAt || o.date) as string | number);
      let key: string | null;
      if (timeframe === 'daily') {
        key = dayKey(d);
      } else if (timeframe === 'monthly') {
        key = monthKey(d);
      } else {
        // Whole weeks back from now: 0 = the last 7 days (the newest bar)
        const weeksAgo = Math.floor((now - d.getTime()) / WEEK_MS);
        key = weeksAgo >= 0 && weeksAgo < bucketCount ? weekKey(weeksAgo) : null;
      }

      if (key && buckets[key]) {
        if (countsAsRevenue(o)) buckets[key].revenue += orderTotal(o);
        buckets[key].orders += 1;
      }
    });

    return Object.values(buckets);
  }, [currentOrders, stats, timeframe]);

  // 5. Payment Methods Breakdown (by the payment's provider, not its method: a Razorpay payment's method is upi, card, …)
  const paymentBreakdown = useMemo((): PaymentBreakdown => {
    let razorpayCount = 0;
    let razorpayAmount = 0;
    let codCount = 0;
    let codAmount = 0;

    currentOrders.forEach((o) => {
      const amount = countsAsRevenue(o) ? orderTotal(o) : 0;
      if (isCodOrder(o)) {
        codCount++;
        codAmount += amount;
      } else {
        razorpayCount++;
        razorpayAmount += amount;
      }
    });

    const totalOrdersCount = currentOrders.length;
    const razorpayPct = totalOrdersCount > 0 ? Math.round((razorpayCount / totalOrdersCount) * 100) : 0;
    const codPct = totalOrdersCount > 0 ? 100 - razorpayPct : 0;

    return {
      razorpay: { count: razorpayCount, amount: razorpayAmount, percent: razorpayPct },
      cod: { count: codCount, amount: codAmount, percent: codPct },
      total: currentOrders.length,
      totalAmount: metrics.totalRevenue,
    };
  }, [currentOrders, metrics.totalRevenue]);

  // 6. Operational Insights Breakdown
  const orderStatusCounts = useMemo((): OrderStatusCounts => {
    const counts: OrderStatusCounts = {
      pending: 0,
      placed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      total: currentOrders.length,
    };

    const bucket = { Pending: 'pending', Placed: 'placed', Processing: 'processing', Shipped: 'shipped', Delivered: 'delivered', Cancelled: 'cancelled' } as const;
    currentOrders.forEach((o) => {
      counts[bucket[fulfillmentOf(o)]]++;
    });

    return counts;
  }, [currentOrders]);

  // Top Products from the items of revenue-counting orders
  const topProducts = useMemo((): TopProduct[] => {
    const stockById = new Map(productsList.map((p) => [p._id, p.stock]));
    const itemMap: Record<string, TopProduct> = {};
    currentOrders.filter(countsAsRevenue).forEach((o) => {
      (o.items || []).forEach((item) => {
        // productId is a populated product on the order list, a plain id on older records
        const productId = typeof item.productId === 'object' ? item.productId?._id : item.productId;
        const id = productId || item._id || item.name || 'unknown';
        if (!itemMap[id]) {
          itemMap[id] = {
            _id: id,
            name: item.name || 'Catalog Product',
            image: item.image,
            unitsSold: 0,
            revenue: 0,
            stock: productId ? stockById.get(productId) : undefined,
          };
        }
        itemMap[id].unitsSold += (item.quantity || 1);
        itemMap[id].revenue += ((item.priceAtTimeOfPurchase || item.price || 0) * (item.quantity || 1));
      });
    });

    // No sales in the range: the panel shows its empty state
    return Object.values(itemMap).sort((a, b) => b.revenue - a.revenue);
  }, [currentOrders, productsList]);

  // Low-Stock Products
  const lowStockProducts = useMemo((): DashboardProduct[] => {
    return productsList
      .filter((p) => (p.stock !== undefined ? p.stock : 50) <= 15)
      .sort((a, b) => (a.stock || 0) - (b.stock || 0));
  }, [productsList]);

  // Customer Insights
  const customerInsights = useMemo((): CustomerInsights => {
    const totalUsers = metrics.totalUsers;
    const returning = metrics.returningUsers;
    const buyers = metrics.newUsers + returning;
    const repeatRate = buyers > 0 ? Math.round((returning / buyers) * 100) : 0;
    const avgOrders = totalUsers > 0 ? (currentOrders.length / totalUsers).toFixed(1) : '—';

    return {
      newUsers: metrics.newUsers,
      returningUsers: returning,
      repeatRate,
      avgOrdersPerUser: avgOrders,
      totalUsers,
    };
  }, [metrics, currentOrders]);

  // 7. Update Status Handler (Drawer & Table)
  const handleUpdateOrderStatus = async (orderId: string, newStatus: OrderStatusValue, reason?: string): Promise<void> => {
    try {
      const res = await axios.post<OrderStatusUpdateResponse>(
        `${backendUrl}/api/v1/order/status`,
        { orderId, status: newStatus, ...(reason && { reason }) },
        { headers: { token } }
      );

      if (res.data.success) {
        setAllOrders((prev) =>
          prev.map((o) =>
            o._id === orderId
              ? {
                  ...o,
                  fulfillmentStatus: res.data.data?.fulfillmentStatus || newStatus,
                  status: res.data.data?.fulfillmentStatus || newStatus,
                  ...(res.data.data?.paymentStatus && { paymentStatus: res.data.data.paymentStatus }),
                }
              : o
          )
        );
        if (selectedOrder && selectedOrder._id === orderId) {
          // prev is the selected order checked just above; the assertion keeps the JS spread as-is
          setSelectedOrder((prev) => ({
            ...prev,
            fulfillmentStatus: newStatus,
            status: newStatus,
          }) as Order);
        }
      } else {
        throw new Error(res.data.message || 'Status update failed');
      }
    } catch (err) {
      throw err;
    }
  };

  // 8. Restock Handler
  const handleRestockSuccess = (productId: string, newStock: number, variants?: ProductVariant[]) => {
    setProductsList((prev) =>
      prev.map((p) => (p._id === productId ? { ...p, stock: newStock, ...(variants && { variants }) } : p))
    );
  };

  // 9. Export Comprehensive Report as CSV
  const handleExportReport = () => {
    try {
      const timestamp = new Date().toISOString().split('T')[0];
      const rows: CsvRow[] = [];

      // Executive Summary
      rows.push(['URBIX - SALES OVERVIEW REPORT']);
      rows.push(['Generated On', new Date().toLocaleString()]);
      rows.push(['Date Range Filter', dateRange]);
      rows.push(['']);
      rows.push(['EXECUTIVE METRICS SUMMARY']);
      rows.push(['Total Revenue', `${currency}${metrics.totalRevenue.toFixed(2)}`]);
      rows.push(['Revenue Change %', metrics.revenueChange === null ? 'No previous-period revenue' : `${metrics.revenueChange.toFixed(2)}%`]);
      rows.push(['Total Orders Placed', metrics.totalOrders]);
      rows.push(['Average Order Value (AOV)', metrics.aov === null ? '—' : `${currency}${metrics.aov.toFixed(2)}`]);
      rows.push(['Conversion Rate', metrics.conversionRate === null ? 'Not tracked' : `${metrics.conversionRate.toFixed(2)}%`]);
      rows.push(['Total Registered Customers', metrics.totalUsers]);
      rows.push(['New Customers', metrics.newUsers]);
      rows.push(['Returning Customers', metrics.returningUsers]);
      rows.push(['Repeat Purchase Rate', `${customerInsights.repeatRate}%`]);
      rows.push(['']);

      // Payment Breakdown
      rows.push(['PAYMENT BREAKDOWN']);
      rows.push(['Method', 'Orders Count', 'Amount Processed', 'Percentage Share']);
      rows.push(['Razorpay (Online)', paymentBreakdown.razorpay.count, `${currency}${paymentBreakdown.razorpay.amount}`, `${paymentBreakdown.razorpay.percent}%`]);
      rows.push(['Cash on Delivery (COD)', paymentBreakdown.cod.count, `${currency}${paymentBreakdown.cod.amount}`, `${paymentBreakdown.cod.percent}%`]);
      rows.push(['']);

      // Recent Orders Table
      rows.push(['RECENT ORDER FULFILLMENT STREAM']);
      rows.push([
        'Order ID',
        'Date Placed',
        'Customer Name',
        'Customer Email',
        'City',
        'Items Count',
        'Total Amount',
        'Payment Method',
        'Payment Status',
        'Fulfillment Status',
      ]);

      currentOrders.forEach((o) => {
        const orderNum = orderRef(o);
        const dateStr = o.createdAt ? new Date(o.createdAt).toLocaleString() : 'N/A';
        const name = `${o.address?.firstName || o.shippingAddress?.firstName || ''} ${o.address?.lastName || o.shippingAddress?.lastName || ''}`.trim();
        const email = o.address?.email || o.shippingAddress?.email || 'N/A';
        const city = o.address?.city || o.shippingAddress?.city || 'N/A';
        const itemsCount = o.items?.length || 0;
        const total = orderTotal(o);
        const payment = isCodOrder(o) ? 'COD' : o.paymentMethod || 'Razorpay';
        const isPaid = o.paymentStatus || (o.payment ? 'Paid' : 'Unpaid');
        const status = FULFILLMENT_LABELS[fulfillmentOf(o)];

        rows.push([
          `"${orderNum}"`,
          `"${dateStr}"`,
          `"${name}"`,
          `"${email}"`,
          `"${city}"`,
          itemsCount,
          total,
          `"${payment}"`,
          `"${isPaid}"`,
          `"${status}"`,
        ]);
      });

      const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + rows.map((e) => e.join(',')).join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `Sales_Overview_Report_${timestamp}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success('Analytics report downloaded successfully');
    } catch (err) {
      toast.error('Failed to export report CSV');
    }
  };

  if (loading && !stats && allOrders.length === 0) {
    return (
      <div className="flex flex-col justify-center items-center h-96 space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-3 border-border border-t-primary"></div>
        <p className="text-sm font-medium font-body text-ink-muted animate-pulse">
          Loading enterprise analytics &amp; operational metrics...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full min-w-0 space-y-6 sm:space-y-7 pb-12">
      {/* SECTION 1: Header and Controls */}
      <DashboardHeader
        dateRange={dateRange}
        setDateRange={setDateRange}
        customDates={customDates}
        setCustomDates={setCustomDates}
        compareWithPrevious={compareWithPrevious}
        setCompareWithPrevious={setCompareWithPrevious}
        lastSyncTime={lastSyncTime}
        onRefresh={() => fetchAllData(true)}
        isRefreshing={isRefreshing}
        onExport={handleExportReport}
      />

      {/* Critical Actions / Needs Attention Panel */}
      <NeedsAttentionSection
        pendingOrdersCount={orderStatusCounts.placed + orderStatusCounts.processing + orderStatusCounts.shipped}
        lowStockCount={lowStockProducts.length || 0}
        pendingReviewsCount={pendingReviewsCount}
        twoFactorEnabled={twoFactorEnabled}
      />

      {/* SECTION 2: Detailed KPI Cards (5-Card Grid) */}
      <KpiCardsSection
        currency={currency}
        metrics={metrics}
        compareWithPrevious={compareWithPrevious}
      />

      {/* SECTION 3: Main Analytics Section (Dual-Axis Chart & Donut Chart) */}
      <MainAnalyticsSection
        currency={currency}
        timeframe={timeframe}
        setTimeframe={setTimeframe}
        chartData={chartData}
        paymentData={paymentBreakdown}
      />

      {/* SECTION 4: Operational Insights (New Row) */}
      <OperationalInsightsSection
        currency={currency}
        orderStatusCounts={orderStatusCounts}
        topProducts={topProducts}
        lowStockProducts={lowStockProducts}
        customerInsights={customerInsights}
        onQuickRestock={(product) => {
          setRestockProduct(product);
          setIsRestockOpen(true);
        }}
      />

      {/* SECTION 5: Improved Recent Orders Table */}
      <RecentOrdersTable
        orders={allOrders}
        currency={currency}
        onSelectOrder={(order) => {
          setSelectedOrder(order);
          setIsDrawerOpen(true);
        }}
      />

      {/* Slide-Over Drawer for Order Details */}
      <OrderDetailsDrawer
        order={selectedOrder}
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedOrder(null);
        }}
        currency={currency}
        onUpdateStatus={handleUpdateOrderStatus}
      />

      {/* Quick Restock Modal */}
      <RestockModal
        product={restockProduct}
        isOpen={isRestockOpen}
        onClose={() => {
          setIsRestockOpen(false);
          setRestockProduct(null);
        }}
        backendUrl={backendUrl}
        token={token}
        onSuccess={handleRestockSuccess}
      />
    </div>
  );
}
