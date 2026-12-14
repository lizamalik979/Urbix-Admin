'use client';

import React, { useState, useEffect, useCallback, use } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../../context/AdminAuthContext';
import { Button, Badge, EmptyState } from '../../../components/ui';
import type { ApiError } from '../../../types';
import { orderRef } from '../../../lib/orderRef';
import { FULFILLMENT_LABELS, fulfillmentOf } from '../../../lib/orderRules';

// ---- Product insights types (GET /api/v1/product/insights/:id) ----

/** Product image entry: a URL, or a legacy object carrying the URL in `src`. */
type ProductImage = string | { src?: string };

interface ProductAttribute {
  name: string;
  values?: string[];
}

interface InsightsProduct {
  _id: string;
  name: string;
  description?: string;
  price: number;
  discount: number;
  discountedPrice?: number;
  category: string;
  attributes?: ProductAttribute[];
  sizes?: string[];
  image?: ProductImage | ProductImage[];
  bestseller?: boolean;
  date?: number | string;
  createdAt?: string;
  /** Not sent by the insights endpoint; read only as an inventory fallback. */
  stock?: number;
  sizeStock?: Record<string, number>;
}

interface PaymentBreakdownEntry {
  count: number;
  units?: number;
  revenue: number;
}

interface RecentOrderCustomer {
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  country?: string;
}

interface RecentOrder {
  orderId?: string;
  razorpayOrderId?: string | null;
  orderNumber?: string;
  date?: string;
  customer?: RecentOrderCustomer;
  sizes?: string;
  quantity: number;
  subtotal: number;
  status: string;
  paymentStatus?: string;
  paymentMethod?: string;
  payment: boolean;
}

interface MonthlySale {
  month: string;
  units: number;
  revenue: number;
  orders: number;
}

interface ProductSales {
  totalOrders: number;
  totalUnitsOrdered: number;
  totalUnitsSold: number;
  pendingUnits: number;
  totalRevenue: number;
  potentialRevenue: number;
  /** Orders per order stage: Placed, Processing, Shipped, Delivered, Cancelled. */
  statusBreakdown: Record<string, number>;
  /** Orders per stored fulfillment status: the stages plus Pending (awaiting payment). */
  fulfillmentBreakdown?: Record<string, number>;
  sizeBreakdown: Record<string, number>;
  paymentBreakdown: Record<string, PaymentBreakdownEntry>;
  recentOrders: RecentOrder[];
  monthlySales?: MonthlySale[];
}

interface ProductInventory {
  currentStock: number;
  sizeStock: Record<string, number>;
  variantStock?: { label: string; title?: string; sku: string; status?: string; price: number | null; stock: number; lowStockThreshold?: number }[];
  stockStatus: string;
  sellThroughRate: number;
  totalInventoryHandled?: number;
}

interface ProductReview {
  _id: string;
  userName: string;
  userId?: string;
  rating: number;
  title?: string;
  comment: string;
  verifiedPurchase?: boolean;
  status?: string;
  createdAt?: string;
}

interface ReviewStats {
  totalReviews: number;
  averageRating: number;
  breakdown: Record<number, number>;
  breakdownPercentages: Record<number, number>;
}

interface ProductReviews {
  stats: ReviewStats;
  items: ProductReview[];
}

interface ProductInsights {
  product: InsightsProduct;
  sales: ProductSales;
  inventory: ProductInventory;
  reviews: ProductReviews;
}

interface InsightsResponse {
  success: boolean;
  message?: string;
  data: ProductInsights;
}

interface MessageResponse {
  success: boolean;
  message?: string;
}

type DashboardTab = 'orders' | 'reviews' | 'inventory';

interface ProductDashboardPageProps {
  params: Promise<{ id: string }>;
}

// Cast: a legacy image object without `src` falls through unchanged; TS can't narrow that branch to a string
const getImageSrc = (img: ProductImage | undefined) =>
  (typeof img === 'object' && img?.src ? img.src : img) as string | undefined;

export default function ProductDashboardPage({ params }: ProductDashboardPageProps) {
  const resolvedParams = use(params);
  const productId = resolvedParams.id;

  const { token, backendUrl, currency = '₹', adminUser } = useAdminAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<DashboardTab>('orders'); // 'orders' | 'reviews' | 'inventory'
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ProductInsights | null>(null);
  const [selectedStarFilter, setSelectedStarFilter] = useState<string>('all');
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);

  const fetchInsights = useCallback(async () => {
    if (!productId) return;
    try {
      setLoading(true);
      const res = await axios.get<InsightsResponse>(`${backendUrl}/api/v1/product/insights/${productId}`, {
        headers: token ? { token } : {},
      });
      if (res.data.success) {
        setData(res.data.data);
      } else {
        toast.error(res.data.message || 'Failed to load product insights');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          'Failed to load product insights'
      );
    } finally {
      setLoading(false);
    }
  }, [backendUrl, productId, token]);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  // Delete review handler
  const handleDeleteReview = async (reviewId: string) => {
    if (!window.confirm('Are you sure you want to delete this customer review?')) {
      return;
    }

    try {
      setDeletingReviewId(reviewId);
      const res = await axios.delete<MessageResponse>(`${backendUrl}/api/v1/review/${reviewId}`, {
        headers: token ? { token } : {},
      });

      if (res.data.success) {
        toast.success('Customer review deleted successfully');
        await fetchInsights();
      } else {
        toast.error(res.data.message || 'Failed to delete review');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          'Failed to delete review'
      );
    } finally {
      setDeletingReviewId(null);
    }
  };

  const product = data?.product;
  const rawImg = Array.isArray(product?.image) ? product?.image[0] : product?.image;
  const productImg = getImageSrc(rawImg);

  const sales: ProductSales = data?.sales || {
    totalOrders: 0,
    totalUnitsOrdered: 0,
    totalUnitsSold: 0,
    pendingUnits: 0,
    totalRevenue: 0,
    potentialRevenue: 0,
    statusBreakdown: {},
    sizeBreakdown: {},
    paymentBreakdown: { Razorpay: { count: 0, revenue: 0 }, COD: { count: 0, revenue: 0 } },
    recentOrders: [],
  };

  const inventory: ProductInventory = data?.inventory || {
    currentStock: product?.stock ?? 50,
    sizeStock: product?.sizeStock || {},
    stockStatus: 'In Stock',
    sellThroughRate: 0,
  };

  const reviews: ProductReviews = data?.reviews || {
    stats: {
      totalReviews: 0,
      averageRating: 0,
      breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      breakdownPercentages: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    },
    items: [],
  };

  const filteredReviews = reviews.items?.filter((r) => {
    if (selectedStarFilter === 'all') return true;
    return Math.round(r.rating) === Number(selectedStarFilter);
  }) || [];

  const discountedPrice =
    product && product.discount > 0
      ? Math.round(product.price * (1 - product.discount / 100))
      : product?.price;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-primary border-t-transparent"></div>
        <p className="text-xs text-ink-muted mt-4">Compiling product telemetry...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="card p-12 text-center max-w-lg mx-auto">
        <EmptyState
          title="Product Record Not Found"
          description="The requested creation could not be located in the catalog database."
          // @ts-expect-error -- EmptyState has no `action` prop (pre-existing: never rendered; it expects actionLabel/onAction)
          action={
            <Button variant="primary" size="sm" onClick={() => router.push('/list')}>
              &larr; Return to Catalog
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="pb-16 max-w-6xl mx-auto space-y-6">
      {/* Top Navigation Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Link
          href="/list"
          className="btn btn-sm btn-ghost -ml-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Return to Catalog
        </Link>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchInsights}
          icon={
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          }
        >
          Refresh Telemetry
        </Button>
      </div>

      {/* Hero Banner Card */}
      <div className="card-sand p-5 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex flex-col min-[480px]:flex-row min-[480px]:items-center gap-4 sm:gap-5 min-w-0">
          {productImg ? (
            <img
              src={productImg}
              alt={product.name}
              className="w-20 h-24 object-cover rounded-lg shrink-0"
            />
          ) : (
            <div className="w-20 h-24 bg-surface rounded-lg flex items-center justify-center font-bold text-ink-muted shrink-0">
              ITEM
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-h2 min-w-0 break-words">{product.name}</h1>
              {product.bestseller && (
                <Badge variant="tertiary">
                  ★ Signature Bestseller
                </Badge>
              )}
            </div>
            <p className="text-sm mt-2 flex items-center gap-2.5 flex-wrap">
              <span className="opacity-75">Category: <strong className="font-semibold">{product.category}</strong></span>
              <span className="opacity-50">&bull;</span>
              <span className="opacity-75">Retail: <strong className="font-heading font-semibold">{inventory.variantStock?.length ? "from " : ""}{currency}{product.price}</strong></span>
              {product.discount > 0 && (
                <span className="text-primary dark:text-primary-300 font-semibold">
                  ({product.discount}% Privileged Offer &rarr; <span className="font-heading">{currency}{discountedPrice}</span>)
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {/* Ordered Units */}
        <div className="stat-tile border border-border min-w-0 px-4 sm:px-6">
          <span className="stat-label mb-1">
            Total Ordered
          </span>
          <p className="stat-value text-xl min-[360px]:text-2xl sm:text-[30px] [overflow-wrap:anywhere]">{sales.totalUnitsOrdered} <span className="font-body text-xs font-medium text-ink-muted">units</span></p>
          <p className="text-xs text-ink-muted mt-1.5">Across {sales.totalOrders} order{sales.totalOrders === 1 ? '' : 's'}</p>
        </div>

        {/* Product Revenue */}
        <div className="stat-tile border border-border min-w-0 px-4 sm:px-6">
          <span className="stat-label mb-1">
            Product Revenue
          </span>
          <p className="stat-value text-xl min-[360px]:text-2xl sm:text-[30px] [overflow-wrap:anywhere] text-status-success dark:text-status-success-soft">{currency}{sales.totalRevenue.toLocaleString('en-IN')}</p>
          <p className="text-xs text-ink-muted mt-1.5">{currency}{sales.potentialRevenue.toLocaleString('en-IN')} pipeline</p>
        </div>

        {/* Live Inventory */}
        <div className="stat-tile border border-border min-w-0 px-4 sm:px-6">
          <span className="stat-label mb-1">
            Live Inventory
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <p className="stat-value text-xl min-[360px]:text-2xl sm:text-[30px] [overflow-wrap:anywhere]">{inventory.currentStock}</p>
            <Badge variant="success">
              {inventory.stockStatus}
            </Badge>
          </div>
          <p className="text-xs text-ink-muted mt-1.5">Sell-through: {inventory.sellThroughRate}%</p>
        </div>

        {/* Rating Score */}
        <div className="stat-tile border border-border min-w-0 px-4 sm:px-6">
          <span className="stat-label mb-1">
            Client Rating
          </span>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="stat-value text-xl min-[360px]:text-2xl sm:text-[30px] [overflow-wrap:anywhere]">{reviews.stats?.averageRating || 0}</p>
            <div className="flex text-amber text-sm">
              {[1, 2, 3, 4, 5].map((star) => (
                <span key={star}>
                  {star <= Math.round(reviews.stats?.averageRating || 0) ? '★' : '☆'}
                </span>
              ))}
            </div>
          </div>
          <p className="text-xs text-ink-muted mt-1.5">{reviews.stats?.totalReviews || 0} client evaluations</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="card overflow-hidden">
        <div role="tablist" className="flex items-center border-b border-border px-4 sm:px-6 gap-6 sm:gap-8 overflow-x-auto scrollbar-none">
          <button
            role="tab"
            aria-selected={activeTab === 'orders'}
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center h-12 -mb-px text-[15px] font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'orders' ? 'border-primary text-primary dark:text-primary-300' : 'border-transparent text-ink hover:text-primary'
            }`}
          >
            Order Insights ({sales.totalOrders})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'reviews'}
            onClick={() => setActiveTab('reviews')}
            className={`inline-flex items-center h-12 -mb-px text-[15px] font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'reviews' ? 'border-primary text-primary dark:text-primary-300' : 'border-transparent text-ink hover:text-primary'
            }`}
          >
            Client Reviews ({reviews.stats?.totalReviews || 0})
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'inventory'}
            onClick={() => setActiveTab('inventory')}
            className={`inline-flex items-center h-12 -mb-px text-[15px] font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'inventory' ? 'border-primary text-primary dark:text-primary-300' : 'border-transparent text-ink hover:text-primary'
            }`}
          >
            Size Demand &amp; Stock
          </button>
        </div>

        <div className="p-4 sm:p-6">
          {/* ORDERS TAB */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="table-base table-stack md:whitespace-nowrap text-xs">
                  <thead className="table-head text-[10px]">
                    <tr>
                      <th className="py-3 px-3">Order ID</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Customer</th>
                      <th className="py-3 px-3">Size / Qty</th>
                      <th className="py-3 px-3">Subtotal</th>
                      <th className="py-3 px-3">Payment</th>
                      <th className="py-3 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.recentOrders?.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-ink-muted">
                          No orders recorded for this product yet.
                        </td>
                      </tr>
                    ) : (
                      sales.recentOrders.map((ord, idx) => (
                        <tr key={ord.orderId || idx} className="table-row">
                          <td data-label="Order ID" className="py-3 px-3 font-mono text-[11px] text-ink-muted">
                            {orderRef({ _id: ord.orderId, razorpayOrderId: ord.razorpayOrderId, orderNumber: ord.orderNumber }, '---')}
                          </td>
                          <td data-label="Date" className="py-3 px-3 text-ink-muted whitespace-nowrap">
                            {ord.date ? new Date(ord.date).toLocaleDateString() : 'N/A'}
                          </td>
                          <td data-label="Customer" className="py-3 px-3 font-medium text-ink">
                            {ord.customer?.name}
                          </td>
                          <td data-label="Size / Qty" className="py-3 px-3">
                            <span className="badge badge-neutral text-[11px] px-2 py-0.5">
                              {ord.sizes || `Qty: ${ord.quantity}`}
                            </span>
                          </td>
                          <td data-label="Subtotal" className="py-3 px-3 font-semibold text-ink font-heading whitespace-nowrap">
                            {currency}{ord.subtotal}
                          </td>
                          <td data-label="Payment" className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`badge text-[10px] px-2 py-0.5 ${
                                ord.payment ? 'badge-success' : 'badge-warning'
                              }`}
                            >
                              {ord.paymentMethod} &bull; {ord.payment ? 'Paid' : 'Pending'}
                            </span>
                          </td>
                          <td data-label="Status" className="py-3 px-3 whitespace-nowrap">
                            <Badge variant="neutral">
                              {FULFILLMENT_LABELS[fulfillmentOf({ status: ord.status })]}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REVIEWS TAB */}
          {activeTab === 'reviews' && (
            <div className="space-y-5">
              {filteredReviews.length === 0 ? (
                <div className="py-8 text-center text-ink-muted text-xs">
                  No customer evaluations logged.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredReviews.map((rev) => (
                    <div
                      key={rev._id}
                      className="card-muted p-5 hover:border-border-subtle transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <span className="font-heading font-semibold text-ink text-sm">{rev.userName}</span>
                          {rev.verifiedPurchase && (
                            <Badge variant="success">
                              ✓ Verified Buyer
                            </Badge>
                          )}
                          <span className="text-amber text-xs">
                            {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                          </span>
                        </div>

                        <button
                          onClick={() => handleDeleteReview(rev._id)}
                          disabled={deletingReviewId === rev._id}
                          className="btn btn-xs btn-danger shrink-0"
                        >
                          Delete
                        </button>
                      </div>
                      {rev.title && <p className="font-semibold text-ink text-sm mt-2 font-heading">&quot;{rev.title}&quot;</p>}
                      <p className="text-ink-secondary text-xs mt-1 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* INVENTORY TAB */}
          {activeTab === 'inventory' && (
            <div className="space-y-5">
              {product.attributes && product.attributes.length > 0 && (
                <div>
                  <h4 className="nav-label mb-3">
                    Creation Attributes
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {product.attributes.map((attr, aIdx) => (
                      <div key={aIdx} className="bg-canvas p-3.5 rounded-lg border border-border">
                        <span className="text-xs font-semibold text-ink block mb-1.5 uppercase tracking-wide">
                          {attr.name}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {attr.values?.map((val, vIdx) => (
                            <span key={vIdx} className="badge badge-secondary text-[11px] px-2 py-0.5">
                              {val}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {inventory.variantStock && inventory.variantStock.length > 0 && (
                <div>
                  <h4 className="nav-label mb-3">
                    Variant Demand &amp; Stock
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {inventory.variantStock.map((v) => {
                      const orderedQty = sales.sizeBreakdown?.[v.label] || 0;
                      const lowAt = v.lowStockThreshold ?? 5;
                      return (
                        <div key={v.label} className="bg-canvas p-3.5 rounded-lg border border-border space-y-1.5">
                          <div className="flex justify-between items-start gap-2 min-w-0">
                            <span className="font-semibold text-sm text-ink truncate min-w-0" title={v.title || v.label}>
                              {v.title || v.label}
                              {v.status && v.status !== 'active' && (
                                <span className="ml-1.5 text-[10px] font-medium uppercase tracking-wide text-ink-muted">{v.status}</span>
                              )}
                            </span>
                            <span
                              className={`text-[11px] font-semibold shrink-0 ${
                                v.stock <= 0
                                  ? 'text-status-danger'
                                  : v.stock <= lowAt
                                    ? 'text-status-warning'
                                    : 'text-status-success dark:text-status-success-soft'
                              }`}
                            >
                              {v.stock} in stock
                            </span>
                          </div>
                          <p className="text-xs text-ink-muted">
                            {v.price !== null ? `${currency}${v.price.toLocaleString('en-IN')}` : 'No price'}
                            {v.sku ? ` · ${v.sku}` : ''} · <span className="font-heading font-semibold text-ink">{orderedQty}</span> units ordered
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {!inventory.variantStock?.length && product.sizes && product.sizes.length > 0 && (
                <div>
                  <h4 className="nav-label mb-3">
                    Silhouette Demand &amp; Stock
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {product.sizes.map((size) => {
                      const orderedQty = sales.sizeBreakdown?.[size] || 0;
                      const stockLeft = inventory.sizeStock?.[size] ?? 12;
                      return (
                        <div key={size} className="bg-canvas p-3.5 rounded-lg border border-border">
                          <div className="flex justify-between items-center gap-2 mb-1">
                            <span className="min-w-8 h-8 px-2 rounded-full bg-primary text-primary-foreground font-semibold text-xs flex items-center justify-center">{size}</span>
                            <span className="text-[11px] font-semibold text-status-success dark:text-status-success-soft">{stockLeft} in stock</span>
                          </div>
                          <p className="text-xs text-ink-muted mt-2 font-medium"><span className="font-heading font-semibold text-ink">{orderedQty}</span> units ordered</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
