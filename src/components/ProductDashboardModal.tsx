'use client';

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import Link from 'next/link';
import type { ApiError } from '../types';
import { formatSpecWeight, specificationsFromProduct } from '../lib/productSpecifications';
import { FULFILLMENT_LABELS, FULFILLMENT_STATUSES, fulfillmentOf } from '../lib/orderRules';
import type {
  Product,
  ProductImage,
  ProductInsights,
  ProductInventoryInsights,
  ProductReviewsInsights,
  ProductSalesInsights,
} from '../types/product';

type InsightsTab = 'orders' | 'reviews' | 'inventory';

interface InsightsResponse {
  success: boolean;
  message?: string;
  data: ProductInsights;
}

interface MutationResponse {
  success: boolean;
  message?: string;
}

export interface ProductDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  token: string;
  backendUrl: string;
  currency?: string;
  onEditProduct?: (product: Product) => void;
}

function getImageSrc(img: ProductImage): string;
function getImageSrc(img: ProductImage | undefined): string | undefined;
function getImageSrc(img: ProductImage | undefined) {
  return typeof img === 'object' && img?.src ? img.src : img;
}

export default function ProductDashboardModal({
  isOpen,
  onClose,
  product,
  token,
  backendUrl,
  currency = '₹',
  onEditProduct,
}: ProductDashboardModalProps) {
  const [activeTab, setActiveTab] = useState<InsightsTab>('orders'); // 'orders' | 'reviews' | 'inventory'
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ProductInsights | null>(null);
  const [selectedStarFilter, setSelectedStarFilter] = useState('all');
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);

  const fetchInsights = useCallback(async () => {
    if (!product?._id) return;
    try {
      setLoading(true);
      const res = await axios.get<InsightsResponse>(`${backendUrl}/api/v1/product/insights/${product._id}`, {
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
  }, [backendUrl, product?._id, token]);

  useEffect(() => {
    if (isOpen && product?._id) {
      fetchInsights();
    }
  }, [isOpen, product?._id, fetchInsights]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Delete review handler (Admin or Product Owner)
  const handleDeleteReview = async (reviewId: string) => {
    if (!window.confirm('Are you sure you want to delete this customer review?')) {
      return;
    }

    try {
      setDeletingReviewId(reviewId);
      const res = await axios.delete<MutationResponse>(`${backendUrl}/api/v1/review/${reviewId}`, {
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

  if (!isOpen) return null;

  const rawImg = Array.isArray(product?.image) ? product?.image[0] : product?.image;
  const productImg = getImageSrc(rawImg);

  const sales: ProductSalesInsights = data?.sales || {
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
    monthlySales: [],
  };

  const inventory: ProductInventoryInsights = data?.inventory || {
    currentStock: product?.stock ?? 50,
    sizeStock: product?.sizeStock || {},
    stockStatus: 'In Stock',
    sellThroughRate: 0,
    totalInventoryHandled: product?.stock ?? 50,
  };

  // Stock per variant when the product has variants, otherwise per size
  const variantStock = inventory.variantStock?.length
    ? inventory.variantStock
    : (product?.variants || []).map((v) => ({ label: v.label, stock: v.stock }));
  const sizes = product?.sizes || [];
  const stockRows = variantStock.length > 0
    ? variantStock.map((v) => ({ key: v.label, stock: v.stock }))
    : sizes.map((size) => ({ key: size, stock: inventory.sizeStock?.[size] ?? Math.floor((inventory.currentStock || 50) / sizes.length) }));

  const reviews: ProductReviewsInsights = data?.reviews || {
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

  return (
    <div className="fixed inset-0 z-50 bg-espresso/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-surface text-ink border border-border rounded-xl shadow-luxury-xl max-w-4xl w-full my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[min(92vh,calc(100dvh-2.5rem))] flex flex-col overflow-y-auto overscroll-contain md:overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* MODAL HEADER */}
        <div className="sticky top-0 z-10 md:static bg-surface border-b border-border px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
            {productImg ? (
              <img
                src={productImg}
                alt={product?.name}
                className="w-11 h-11 sm:w-13 sm:h-13 object-cover rounded-lg border border-border shrink-0"
              />
            ) : (
              <div className="w-11 h-11 sm:w-13 sm:h-13 bg-canvas-muted rounded-lg border border-border flex items-center justify-center text-xs font-bold text-ink-faint shrink-0">
                PROD
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-x-2 gap-y-1 flex-wrap min-w-0">
                <h3 className="text-h3 line-clamp-2 sm:line-clamp-1 [overflow-wrap:anywhere] min-w-0 max-w-full">
                  {product?.name || 'Product Dashboard'}
                </h3>
                {product?.bestseller && (
                  <span className="badge badge-warning text-[10px] px-2 py-0.5 uppercase tracking-wider">
                    ★ Bestseller
                  </span>
                )}
                <span className="badge badge-neutral text-[10px] px-2 py-0.5 max-w-full truncate">
                  {product?.category}
                </span>
              </div>
              <p className="text-xs text-ink-muted mt-1 flex flex-wrap items-center gap-x-2">
                <span>Base: <strong className="font-heading font-semibold text-ink">{currency}{product?.price}</strong></span>
                {product && product.discount > 0 && (
                  <span className="text-status-success dark:text-status-success-soft font-semibold">
                    ({product.discount}% OFF &rarr; <span className="font-heading">{currency}{discountedPrice}</span>)
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
            <button
              onClick={fetchInsights}
              disabled={loading}
              className="btn btn-sm btn-ghost px-2.5 lg:px-4"
              title="Refresh insights data"
            >
              <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span className="hidden lg:inline">Refresh</span>
            </button>

            {product?._id && (
              <Link
                href={`/product-dashboard/${product._id}`}
                className="btn btn-sm btn-ghost px-2.5 lg:px-4"
                title="Open full page dashboard"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
                <span className="hidden lg:inline">Full View</span>
              </Link>
            )}

            {onEditProduct && (
              <button
                onClick={() => product && onEditProduct(product)}
                className="btn btn-sm btn-outline hidden sm:inline-flex"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
                <span className="hidden sm:inline">Edit Product</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="btn btn-ghost btn-icon w-9 h-9 p-0 text-xl leading-none"
              title="Close modal (Esc)"
            >
              &times;
            </button>
          </div>
        </div>

        {/* 4 HIGH IMPACT KPI METRIC CARDS STRIP */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 p-3 sm:p-4 bg-canvas border-b border-border shrink-0">
          
          {/* 1. Units Ordered */}
          <div className="stat-tile border border-border px-3 sm:px-4 py-3 sm:py-3.5 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="stat-label text-xs">Ordered Units</span>
              <div className="w-7 h-7 rounded-full bg-status-info-bg text-status-info dark:bg-status-info-deep dark:text-status-info-soft flex items-center justify-center">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
            </div>
            <p className="stat-value text-xl sm:text-2xl [overflow-wrap:anywhere]">
              {sales.totalUnitsOrdered}{" "}
              <span className="font-body text-xs font-semibold text-ink-muted">units</span>
            </p>
            <p className="text-[11px] text-ink-muted mt-1 truncate">
              Across <strong className="text-ink-secondary">{sales.totalOrders}</strong> total order{sales.totalOrders === 1 ? '' : 's'}
            </p>
          </div>

          {/* 2. Total Revenue */}
          <div className="stat-tile border border-border px-3 sm:px-4 py-3 sm:py-3.5 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="stat-label text-xs">Product Revenue</span>
              <div className="w-7 h-7 rounded-full bg-status-success-bg text-status-success dark:bg-status-success-deep dark:text-status-success-soft flex items-center justify-center">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <p className="stat-value text-xl sm:text-2xl [overflow-wrap:anywhere] text-status-success dark:text-status-success-soft">
              {currency}{sales.totalRevenue.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-ink-muted mt-1 truncate">
              {currency}{sales.potentialRevenue.toLocaleString('en-IN')} total pipeline
            </p>
          </div>

          {/* 3. Current Stock & Velocity */}
          <div className="stat-tile border border-border px-3 sm:px-4 py-3 sm:py-3.5 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="stat-label text-xs">Live Inventory</span>
              <div className="w-7 h-7 rounded-full bg-primary-50 text-primary dark:bg-primary/20 dark:text-primary-300 flex items-center justify-center">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="stat-value text-xl sm:text-2xl [overflow-wrap:anywhere]">{inventory.currentStock}</p>
              <span
                className={`badge text-[10px] px-2 py-0.5 ${
                  inventory.currentStock === 0
                    ? 'badge-danger'
                    : inventory.currentStock <= 10
                    ? 'badge-warning'
                    : 'badge-success'
                }`}
              >
                {inventory.stockStatus}
              </span>
            </div>
            <p className="text-[11px] text-ink-muted mt-1 truncate">
              Sell-through: <strong className="text-ink-secondary">{inventory.sellThroughRate}%</strong>
            </p>
          </div>

          {/* 4. Customer Rating */}
          <div className="stat-tile border border-border px-3 sm:px-4 py-3 sm:py-3.5 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="stat-label text-xs">Customer Rating</span>
              <div className="w-7 h-7 rounded-full bg-status-warning-bg dark:bg-status-warning-deep flex items-center justify-center">
                <svg className="w-3.5 h-3.5 fill-amber stroke-amber" viewBox="0 0 24 24">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5">
              <p className="stat-value text-xl sm:text-2xl [overflow-wrap:anywhere]">
                {reviews.stats?.averageRating || 0}
              </p>
              <div className="flex text-amber text-xs">
                {[1, 2, 3, 4, 5].map((star) => (
                  <span key={star}>
                    {star <= Math.round(reviews.stats?.averageRating || 0) ? '★' : '☆'}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-ink-muted mt-1 truncate">
              From <strong className="text-ink-secondary">{reviews.stats?.totalReviews || 0}</strong> review{reviews.stats?.totalReviews === 1 ? '' : 's'}
            </p>
          </div>

        </div>

        {/* TABS NAVIGATION */}
        <div role="tablist" className="flex items-center border-b border-border bg-surface px-4 sm:px-5 shrink-0 gap-6 overflow-x-auto scrollbar-none">
          <button
            role="tab"
            aria-selected={activeTab === 'orders'}
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-2 h-12 -mb-px text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'orders'
                ? 'border-primary text-primary dark:text-primary-300'
                : 'border-transparent text-ink-muted hover:text-primary'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            Order Insights ({sales.totalOrders})
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'reviews'}
            onClick={() => setActiveTab('reviews')}
            className={`inline-flex items-center gap-2 h-12 -mb-px text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'reviews'
                ? 'border-primary text-primary dark:text-primary-300'
                : 'border-transparent text-ink-muted hover:text-primary'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            Reviews &amp; Ratings ({reviews.stats?.totalReviews || 0})
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'inventory'}
            onClick={() => setActiveTab('inventory')}
            className={`inline-flex items-center gap-2 h-12 -mb-px text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'inventory'
                ? 'border-primary text-primary dark:text-primary-300'
                : 'border-transparent text-ink-muted hover:text-primary'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
            Size Demand &amp; Stock
          </button>
        </div>

        {/* MODAL BODY (SCROLLABLE) */}
        <div className="md:flex-1 md:overflow-y-auto p-3 sm:p-5 space-y-6 bg-canvas">
          {loading ? (
            <div className="py-16 text-center">
              <div className="inline-block animate-spin rounded-full h-9 w-9 border-b-2 border-primary"></div>
              <p className="text-xs text-ink-muted mt-3 font-medium">Loading product insights and analytics...</p>
            </div>
          ) : (
            <>
              {/* TAB 1: ORDER INSIGHTS */}
              {activeTab === 'orders' && (
                <div className="space-y-5">
                  {/* Fulfillment Status Badges & Payment Split */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Status Breakdown */}
                    <div className="card p-4 sm:p-5">
                      <h4 className="nav-label mb-3">
                        Fulfillment Status Pipeline
                      </h4>
                      <div className="grid grid-cols-3 gap-2">
                        {FULFILLMENT_STATUSES.map((s) => [
                          FULFILLMENT_LABELS[s],
                          (s === 'Pending' ? sales.fulfillmentBreakdown?.Pending : sales.statusBreakdown?.[s]) || 0,
                        ] as const).map(([statusName, count]) => (
                          <div
                            key={statusName}
                            className="bg-canvas border border-border p-2.5 rounded-lg text-center"
                          >
                            <span className="font-heading text-base font-semibold text-ink block leading-tight">{count}</span>
                            <span className="text-[10px] text-ink-muted leading-tight block mt-0.5">
                              {statusName}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Payment Method Split */}
                    <div className="card p-4 sm:p-5">
                      <h4 className="nav-label mb-3">
                        Payment Methods Split
                      </h4>
                      <div className="space-y-3">
                        <div>
                          <div className="flex flex-wrap justify-between gap-x-3 text-xs mb-1">
                            <span className="font-semibold text-ink flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-status-info inline-block"></span>
                              Online (Razorpay)
                            </span>
                            <span className="text-ink-secondary font-medium">
                              {sales.paymentBreakdown?.Razorpay?.units || 0} units &bull; <span className="font-heading">{currency}{sales.paymentBreakdown?.Razorpay?.revenue || 0}</span>
                            </span>
                          </div>
                          <div className="w-full bg-canvas-muted h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-status-info h-2 rounded-full"
                              style={{
                                width: `${
                                  sales.totalUnitsOrdered > 0
                                    ? Math.round(
                                        ((sales.paymentBreakdown?.Razorpay?.units || 0) /
                                          sales.totalUnitsOrdered) *
                                          100
                                      )
                                    : 0
                                }%`,
                              }}
                            ></div>
                          </div>
                        </div>

                        <div>
                          <div className="flex flex-wrap justify-between gap-x-3 text-xs mb-1">
                            <span className="font-semibold text-ink flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-status-success inline-block"></span>
                              Cash on Delivery (COD)
                            </span>
                            <span className="text-ink-secondary font-medium">
                              {sales.paymentBreakdown?.COD?.units || 0} units &bull; <span className="font-heading">{currency}{sales.paymentBreakdown?.COD?.revenue || 0}</span>
                            </span>
                          </div>
                          <div className="w-full bg-canvas-muted h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-status-success h-2 rounded-full"
                              style={{
                                width: `${
                                  sales.totalUnitsOrdered > 0
                                    ? Math.round(
                                        ((sales.paymentBreakdown?.COD?.units || 0) /
                                          sales.totalUnitsOrdered) *
                                          100
                                      )
                                    : 0
                                }%`,
                              }}
                            ></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Customer Orders Containing this Product */}
                  <div className="card overflow-hidden">
                    <div className="px-4 sm:px-5 py-4 border-b border-border flex justify-between items-center gap-3">
                      <div className="min-w-0">
                        <h4 className="nav-label">
                          Recent Customer Orders ({sales.recentOrders?.length || 0})
                        </h4>
                        <p className="text-[11px] text-ink-muted mt-0.5">
                          Customers who bought this product and order status
                        </p>
                      </div>

                      <Link
                        href="/orders"
                        className="text-xs font-semibold text-primary dark:text-primary-300 hover:underline flex items-center gap-1 whitespace-nowrap"
                      >
                        All Orders &rarr;
                      </Link>
                    </div>

                    {sales.recentOrders?.length === 0 ? (
                      <div className="py-12 text-center text-ink-faint text-xs">
                        <svg className="w-10 h-10 mx-auto text-ink-faint mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                        </svg>
                        No orders recorded for this product yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="table-base table-stack md:whitespace-nowrap text-xs">
                          <thead className="table-head text-[10px]">
                            <tr>
                              <th className="py-2.5 px-3">Order ID</th>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Customer</th>
                              <th className="py-2.5 px-3">Size / Qty</th>
                              <th className="py-2.5 px-3">Subtotal</th>
                              <th className="py-2.5 px-3">Payment</th>
                              <th className="py-2.5 px-3">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sales.recentOrders.map((ord, idx) => (
                              <tr key={ord.orderId || idx} className="table-row">
                                <td data-label="Order ID" className="py-2.5 px-3 font-mono text-[11px] text-ink-secondary">
                                  #{ord.orderId ? ord.orderId.slice(-6).toUpperCase() : '---'}
                                </td>
                                <td data-label="Date" className="py-2.5 px-3 text-ink-muted whitespace-nowrap">
                                  {ord.date ? new Date(ord.date).toLocaleDateString() : 'N/A'}
                                </td>
                                <td data-label="Customer" className="py-2.5 px-3 font-medium text-ink">
                                  <div>{ord.customer?.name}</div>
                                  {ord.customer?.city && (
                                    <span className="text-[10px] text-ink-faint">{ord.customer.city}</span>
                                  )}
                                </td>
                                <td data-label="Size / Qty" className="py-2.5 px-3">
                                  <span className="badge badge-neutral text-[11px] px-2 py-0.5">
                                    {ord.sizes || `Qty: ${ord.quantity}`}
                                  </span>
                                </td>
                                <td data-label="Subtotal" className="py-2.5 px-3 font-heading font-semibold text-ink whitespace-nowrap">
                                  {currency}{ord.subtotal}
                                </td>
                                <td data-label="Payment" className="py-2.5 px-3 whitespace-nowrap">
                                  <span
                                    className={`badge text-[10px] px-2 py-0.5 ${
                                      ord.payment
                                        ? 'badge-success'
                                        : 'badge-warning'
                                    }`}
                                  >
                                    {ord.paymentMethod} &bull; {ord.payment ? 'Paid' : 'Pending'}
                                  </span>
                                </td>
                                <td data-label="Status" className="py-2.5 px-3 whitespace-nowrap">
                                  <span className="badge badge-neutral text-[10px] px-2 py-0.5">
                                    {FULFILLMENT_LABELS[fulfillmentOf({ status: ord.status })]}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: REVIEWS & RATINGS */}
              {activeTab === 'reviews' && (
                <div className="space-y-5">
                  {/* Ratings Breakdown Summary Header */}
                  <div className="card p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Big Score Block */}
                    <div className="flex flex-col items-center justify-center text-center p-3 md:border-r md:border-border">
                      <span className="font-heading text-4xl font-semibold text-ink">
                        {reviews.stats?.averageRating || 0}
                      </span>
                      <div className="flex text-amber text-base my-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span key={star}>
                            {star <= Math.round(reviews.stats?.averageRating || 0) ? '★' : '☆'}
                          </span>
                        ))}
                      </div>
                      <span className="text-xs text-ink-muted font-medium">
                        Based on {reviews.stats?.totalReviews || 0} customer review{reviews.stats?.totalReviews === 1 ? '' : 's'}
                      </span>
                    </div>

                    {/* Progress Bars for Stars 5 through 1 */}
                    <div className="md:col-span-2 space-y-1.5 pl-0 md:pl-4 justify-center flex flex-col">
                      {[5, 4, 3, 2, 1].map((star) => {
                        const count = reviews.stats?.breakdown?.[star] || 0;
                        const pct = reviews.stats?.breakdownPercentages?.[star] || 0;
                        return (
                          <button
                            key={star}
                            onClick={() =>
                              setSelectedStarFilter(selectedStarFilter === String(star) ? 'all' : String(star))
                            }
                            className={`flex items-center gap-2 text-xs w-full text-left px-2 py-1 rounded-full transition-colors cursor-pointer ${
                              selectedStarFilter === String(star)
                                ? 'bg-primary-50 dark:bg-primary/15 font-bold'
                                : 'hover:bg-canvas'
                            }`}
                          >
                            <span className="w-12 text-ink-secondary shrink-0 font-medium">{star} Star</span>
                            <div className="flex-1 bg-canvas-muted h-2.5 rounded-full overflow-hidden">
                              <div
                                className="bg-amber h-2.5 rounded-full"
                                style={{ width: `${pct}%` }}
                              ></div>
                            </div>
                            <span className="w-16 text-right text-ink-muted shrink-0 text-[11px] whitespace-nowrap">
                              {count} ({pct}%)
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Filter pill bar */}
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-ink-muted font-semibold">Filter:</span>
                      {['all', '5', '4', '3', '2', '1'].map((val) => (
                        <button
                          key={val}
                          onClick={() => setSelectedStarFilter(val)}
                          className={`btn btn-xs ${
                            selectedStarFilter === val
                              ? 'btn-primary'
                              : 'btn-secondary'
                          }`}
                        >
                          {val === 'all' ? 'All Reviews' : `${val} ★`}
                        </button>
                      ))}
                    </div>

                    <span className="text-xs text-ink-faint">
                      Showing {filteredReviews.length} of {reviews.items?.length || 0} reviews
                    </span>
                  </div>

                  {/* Review Cards List */}
                  {filteredReviews.length === 0 ? (
                    <div className="card py-12 text-center text-ink-faint text-xs">
                      <svg className="w-10 h-10 mx-auto text-ink-faint mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                      </svg>
                      {reviews.items?.length === 0
                        ? 'No customer reviews submitted for this product yet.'
                        : 'No reviews match the selected star rating filter.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredReviews.map((rev) => (
                        <div
                          key={rev._id}
                          className="card p-4 sm:p-5 hover:border-border-subtle transition-colors"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground font-heading font-semibold flex items-center justify-center text-sm shrink-0">
                                {rev.userName ? rev.userName[0].toUpperCase() : 'U'}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h5 className="font-heading font-semibold text-ink text-sm">{rev.userName || 'Customer'}</h5>
                                  {rev.verifiedPurchase && (
                                    <span className="badge badge-success text-[10px] px-2 py-0.5">
                                      &check; Verified Purchase
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <div className="flex text-amber text-xs">
                                    {[1, 2, 3, 4, 5].map((s) => (
                                      <span key={s}>{s <= rev.rating ? '★' : '☆'}</span>
                                    ))}
                                  </div>
                                  <span className="text-[10px] text-ink-faint">
                                    {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : ''}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Delete Review Button */}
                            <button
                              onClick={() => handleDeleteReview(rev._id)}
                              disabled={deletingReviewId === rev._id}
                              className="btn btn-xs btn-danger shrink-0"
                              title="Delete customer review"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                              <span className="hidden sm:inline">Delete</span>
                            </button>
                          </div>

                          {rev.title && (
                            <p className="font-semibold text-ink text-sm mt-3">{rev.title}</p>
                          )}
                          <p className="text-ink-secondary text-xs mt-1 leading-relaxed">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: SIZE DEMAND & INVENTORY */}
              {activeTab === 'inventory' && (
                <div className="space-y-5">
                  {/* Size Demand vs Stock Comparison */}
                  <div className="card p-4 sm:p-5">
                    <h4 className="nav-label mb-2">
                      Variant Demand &amp; Stock Levels
                    </h4>
                    <p className="text-xs text-ink-muted mb-4">
                      Breakdown of ordered units per {variantStock.length > 0 ? 'variant' : 'size'} compared to available inventory.
                    </p>

                    {stockRows.length > 0 ? (
                      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
                        {stockRows.map(({ key: size, stock: currentStock }) => {
                          const orderedQty = sales.sizeBreakdown?.[size] || 0;
                          const totalHandled = orderedQty + currentStock;
                          const demandPct = totalHandled > 0 ? Math.round((orderedQty / totalHandled) * 100) : 0;

                          return (
                            <div
                              key={size}
                              className="bg-canvas border border-border p-3.5 rounded-lg hover:border-border-subtle transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <span
                                  title={size}
                                  className="min-w-8 h-8 px-2 rounded-full bg-primary text-primary-foreground font-semibold flex items-center justify-center text-xs truncate max-w-[9rem]"
                                >
                                  {size}
                                </span>
                                <span
                                  className={`badge text-[10px] px-2 py-0.5 ${
                                    currentStock === 0
                                      ? 'badge-danger'
                                      : currentStock <= 5
                                      ? 'badge-warning'
                                      : 'badge-success'
                                  }`}
                                >
                                  {currentStock} in stock
                                </span>
                              </div>

                              <p className="text-xs font-semibold text-ink mt-2">
                                <span className="font-heading">{orderedQty}</span> units ordered
                              </p>

                              <div className="w-full bg-border h-1.5 rounded-full overflow-hidden mt-2">
                                <div
                                  className="bg-primary h-1.5 rounded-full"
                                  style={{ width: `${demandPct}%` }}
                                ></div>
                              </div>
                              <span className="text-[10px] text-ink-muted mt-1 block">
                                {demandPct}% sold through
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-faint">No specific sizes registered for this product.</p>
                    )}
                  </div>

                  {/* Product Metadata & Specifications */}
                  <div className="card p-4 sm:p-5 space-y-3">
                    <h4 className="nav-label">
                      Product Specifications
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                      <div>
                        <span className="text-ink-faint text-[11px] block">Product ID</span>
                        <span className="font-mono font-semibold text-ink text-[11px] break-all">
                          {product?._id}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-faint text-[11px] block">Category</span>
                        <span className="font-semibold text-ink">
                          {product?.category}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-faint text-[11px] block">Pricing</span>
                        <span className="font-heading font-semibold text-ink">
                          {currency}{product?.price}{' '}
                          {product && product.discount > 0 && (
                            <span className="font-body text-status-success dark:text-status-success-soft">({product.discount}% OFF)</span>
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="text-ink-faint text-[11px] block">Added Date</span>
                        <span className="font-semibold text-ink">
                          {product?.date ? new Date(product.date).toLocaleDateString() : 'N/A'}
                        </span>
                      </div>
                    </div>

                    {/* Saved specifications (weight, servings, shelf life, ingredients, benefits) */}
                    {product && <SavedSpecifications product={product} />}

                    {/* Dynamic Attributes & Custom Specifications */}
                    {product?.attributes && product.attributes.length > 0 && (
                      <div className="pt-3 border-t border-border">
                        <h5 className="nav-label text-ink-secondary mb-2">
                          Configured Variants &amp; Attributes
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                          {product.attributes.map((attr, aIdx) => (
                            <div key={aIdx} className="p-3 bg-canvas border border-border rounded-lg">
                              <span className="text-[11px] font-bold text-ink block mb-1.5 uppercase tracking-wide">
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

                    {product?.description && (
                      <div className="pt-3 border-t border-border">
                        <span className="text-ink-faint text-[11px] block mb-1">Description</span>
                        <p className="text-xs text-ink-secondary leading-relaxed bg-canvas p-3 rounded-lg border border-border">
                          {product.description}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="sticky bottom-0 z-10 md:static bg-surface px-4 sm:px-5 py-3 border-t border-border flex justify-between items-center shrink-0">
          <div />

          <div className="flex items-center gap-2">
            {onEditProduct && (
              <button
                onClick={() => product && onEditProduct(product)}
                className="btn btn-sm btn-primary"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
                Edit Product
              </button>
            )}

            <button
              onClick={onClose}
              className="btn btn-sm btn-secondary"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

/** The product's saved specifications, read-only; nothing when none are filled in. */
function SavedSpecifications({ product }: { product: Product }) {
  const spec = specificationsFromProduct(product);
  const facts = [
    { label: 'Net weight / volume', value: formatSpecWeight(spec.weight, spec.weightUnit) },
    { label: 'Servings', value: spec.servings },
    { label: 'Shelf life', value: spec.shelfLife },
  ].filter((f) => f.value);
  if (facts.length === 0 && spec.ingredients.length === 0 && spec.benefits.length === 0) return null;

  return (
    <div className="pt-3 border-t border-border space-y-3">
      {facts.length > 0 && (
        <dl className="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-ink-faint text-[11px]">{f.label}</dt>
              <dd className="font-semibold text-ink">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {spec.ingredients.length > 0 && (
        <div>
          <span className="text-ink-faint text-[11px] block mb-1">Ingredients</span>
          <p className="text-xs text-ink-secondary leading-relaxed">{spec.ingredients.join(', ')}</p>
        </div>
      )}
      {spec.benefits.length > 0 && (
        <div>
          <span className="text-ink-faint text-[11px] block mb-1">Key benefits</span>
          <ul className="space-y-1 text-xs text-ink-secondary list-disc pl-4">
            {spec.benefits.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
