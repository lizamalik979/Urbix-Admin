'use client';

import React from 'react';
import Link from 'next/link';
import { 
  Package, 
  AlertTriangle, 
  Award, 
  UserCheck, 
  ExternalLink, 
  CheckCircle2, 
} from 'lucide-react';
import { Button, Badge } from '../ui';
import type { ImageSource } from '../../types/order';
import type {
  CustomerInsights,
  DashboardProduct,
  OrderStatusCounts,
  TopProduct,
} from '../../types/dashboard';
import { FULFILLMENT_LABELS } from '../../lib/orderRules';

const getImageSrc = (img: ImageSource | undefined): string | null => {
  if (!img) return null;
  if (Array.isArray(img)) return getImageSrc(img[0]);
  if (typeof img === 'object' && img?.src) return img.src;
  // An object without a truthy src falls through unchanged, exactly as in the JS original
  return img as string;
};

export interface OperationalInsightsSectionProps {
  currency?: string;
  orderStatusCounts?: OrderStatusCounts;
  topProducts?: TopProduct[];
  lowStockProducts?: DashboardProduct[];
  customerInsights?: CustomerInsights;
  onQuickRestock?: (product: DashboardProduct) => void;
}

export default function OperationalInsightsSection({
  currency = '₹',
  orderStatusCounts = {
    pending: 0,
    placed: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    total: 0,
  },
  topProducts = [],
  lowStockProducts = [],
  customerInsights = {
    newUsers: 0,
    returningUsers: 0,
    repeatRate: 0,
    avgOrdersPerUser: '—',
    totalUsers: 0,
  },
  onQuickRestock,
}: OperationalInsightsSectionProps) {
  const totalOrders = orderStatusCounts.total || 1;
  const statusItems = [
    { label: FULFILLMENT_LABELS.Pending, count: orderStatusCounts.pending, color: 'bg-ink-faint' },
    { label: FULFILLMENT_LABELS.Placed, count: orderStatusCounts.placed, color: 'bg-primary' },
    { label: FULFILLMENT_LABELS.Processing, count: orderStatusCounts.processing, color: 'bg-status-warning' },
    { label: FULFILLMENT_LABELS.Shipped, count: orderStatusCounts.shipped, color: 'bg-status-info' },
    { label: FULFILLMENT_LABELS.Delivered, count: orderStatusCounts.delivered, color: 'bg-status-success' },
    { label: FULFILLMENT_LABELS.Cancelled, count: orderStatusCounts.cancelled, color: 'bg-status-danger' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4 sm:gap-5">
      {/* 1. Order Status Breakdown */}
      <div className="card card-hover p-5 flex flex-col justify-between overflow-hidden min-w-0">
        <div className="min-w-0">
          <div className="flex items-center justify-between pb-3.5 border-b border-border gap-2">
            <div className="min-w-0">
              <h3 className="text-h4 truncate">Fulfillment Pipeline</h3>
              <p className="text-xs font-body text-ink-muted truncate">Order cycle distribution</p>
            </div>
            <div className="p-2 bg-canvas border border-border text-primary rounded-full shrink-0">
              <Package className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {statusItems.map((item) => {
              const percent = Math.round((item.count / totalOrders) * 100);
              return (
                <div key={item.label} className="min-w-0">
                  <div className="flex justify-between text-xs font-body mb-1.5 gap-1">
                    <span className="font-medium text-ink-secondary truncate">{item.label}</span>
                    <span className="text-ink-muted font-heading tabular-nums text-[11px] shrink-0">
                      {item.count} ({percent}%)
                    </span>
                  </div>
                  <div className="w-full bg-canvas-muted h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`${item.color} h-full rounded-full transition-all duration-500`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs font-body gap-1 min-w-0">
          <span className="text-ink-muted truncate">Completion Rate:</span>
          <span className="font-heading font-semibold text-status-success dark:text-status-success-soft shrink-0">
            {Math.round(((orderStatusCounts.delivered || 0) / totalOrders) * 100)}%
          </span>
        </div>
      </div>

      {/* 2. Top Products */}
      <div className="card card-hover p-5 flex flex-col justify-between overflow-hidden min-w-0">
        <div className="min-w-0">
          <div className="flex items-center justify-between pb-3.5 border-b border-border gap-2">
            <div className="min-w-0">
              <h3 className="text-h4 truncate">Top Products</h3>
              <p className="text-xs font-body text-ink-muted truncate">Highest volume catalog items</p>
            </div>
            <div className="p-2 bg-canvas border border-border text-primary rounded-full shrink-0">
              <Award className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-3 divide-y divide-border">
            {topProducts.length === 0 ? (
              <p className="py-6 text-center text-xs font-body text-ink-muted">No sales recorded yet</p>
            ) : (
              topProducts.slice(0, 4).map((p, idx) => {
                const imgUrl = getImageSrc(p.image);
                return (
                  <div key={p._id || idx} className="py-2.5 flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-canvas border border-border overflow-hidden shrink-0 flex items-center justify-center">
                      {imgUrl ? (
                        <img src={imgUrl} alt={p.name} className="w-full h-full object-cover" />
                      ) : (
                        <Package className="w-4 h-4 text-ink-faint" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-ink truncate font-heading" title={p.name}>
                        {p.name}
                      </p>
                      <p className="text-xs font-body text-ink-muted truncate">
                        {p.unitsSold || 0} units &bull; <span className="font-heading font-semibold text-ink">{currency}{(p.revenue || 0).toLocaleString('en-IN')}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="badge badge-neutral px-2 py-0.5 text-[10px]">
                        {p.stock !== undefined ? `${p.stock} left` : 'In stock'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <Link
          href="/list"
          className="mt-3 pt-3 border-t border-border text-[13px] font-semibold font-body text-primary hover:text-brown dark:text-primary-300 flex items-center justify-between transition-colors min-w-0"
        >
          <span className="truncate">View Catalog Inventory</span>
          <ExternalLink className="w-3 h-3 shrink-0 ml-1" />
        </Link>
      </div>

      {/* 3. Low-Stock Alerts */}
      <div className="card card-hover p-5 flex flex-col justify-between overflow-hidden min-w-0">
        <div className="min-w-0">
          <div className="flex items-center justify-between pb-3.5 border-b border-border gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="text-h4 truncate">Inventory Watch</h3>
              {lowStockProducts.length > 0 && (
                <Badge variant="warning" size="sm">
                  {lowStockProducts.length} Alert{lowStockProducts.length > 1 ? 's' : ''}
                </Badge>
              )}
            </div>
            <div className="p-2 bg-canvas border border-border text-status-warning dark:text-status-warning-soft rounded-full shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-3 space-y-2.5">
            {lowStockProducts.length === 0 ? (
              <div className="py-8 text-center text-xs font-body text-ink-muted flex flex-col items-center gap-1.5">
                <CheckCircle2 className="w-5 h-5 text-status-success dark:text-status-success-soft" />
                <span className="font-semibold text-ink">All catalog inventory healthy</span>
                <span className="text-[11px] text-ink-faint">No items below threshold (&le;15)</span>
              </div>
            ) : (
              lowStockProducts.slice(0, 4).map((p, idx) => (
                <div
                  key={p._id || idx}
                  className="p-2.5 pl-3.5 rounded-lg bg-canvas border border-border flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-ink truncate font-heading" title={p.name}>
                      {p.name}
                    </p>
                    <p className="text-[11px] font-body text-ink-muted truncate">
                      {p.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`badge px-2 py-0.5 text-[10px] ${
                        (p.stock || 0) <= 5
                          ? 'badge-danger'
                          : 'badge-warning'
                      }`}
                    >
                      {p.stock || 0} left
                    </span>
                    <button
                      onClick={() => onQuickRestock && onQuickRestock(p)}
                      className="btn btn-xs btn-tertiary"
                    >
                      Restock
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-border text-xs font-body text-ink-muted truncate">
          Alert threshold: &le; 15 units in atelier stock
        </div>
      </div>

      {/* 4. Customer Insights */}
      <div className="card card-hover p-5 flex flex-col justify-between overflow-hidden min-w-0">
        <div className="min-w-0">
          <div className="flex items-center justify-between pb-3.5 border-b border-border gap-2">
            <div className="min-w-0">
              <h3 className="text-h4 truncate">Client Loyalty</h3>
              <p className="text-xs font-body text-ink-muted truncate">Patron retention &amp; repeat purchases</p>
            </div>
            <div className="p-2 bg-canvas border border-border text-primary rounded-full shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div className="bg-canvas px-4 py-3.5 rounded-lg border border-border">
              <span className="nav-label text-[10px] text-ink-muted block truncate">
                Repeat Patron Rate
              </span>
              <div className="mt-1 flex items-baseline justify-between gap-1">
                <span className="stat-value text-[28px]">
                  {customerInsights.repeatRate || 0}%
                </span>
                <Badge variant="success" size="sm">
                  Optimal
                </Badge>
              </div>
              <p className="text-[11px] font-body text-ink-faint mt-1 truncate">High-end retail benchmark: ~28-35%</p>
            </div>

            <div className="min-w-0">
              <div className="flex justify-between text-xs font-body text-ink-secondary mb-1.5 gap-1 min-w-0">
                <span className="flex items-center gap-1.5 truncate">
                  <span className="w-2 h-2 rounded-full bg-primary shrink-0"></span>
                  <span className="truncate">New ({customerInsights.newUsers})</span>
                </span>
                <span className="flex items-center gap-1.5 truncate">
                  <span className="w-2 h-2 rounded-full bg-amber shrink-0"></span>
                  <span className="truncate">Returning ({customerInsights.returningUsers})</span>
                </span>
              </div>
              <div className="w-full bg-canvas-muted h-1.5 rounded-full overflow-hidden flex">
                <div
                  className="bg-primary h-full"
                  style={{
                    width: `${
                      customerInsights.totalUsers > 0
                        ? (customerInsights.newUsers / customerInsights.totalUsers) * 100
                        : 50
                    }%`,
                  }}
                />
                <div
                  className="bg-amber h-full"
                  style={{
                    width: `${
                      customerInsights.totalUsers > 0
                        ? (customerInsights.returningUsers / customerInsights.totalUsers) * 100
                        : 50
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs font-body text-ink-muted gap-1 min-w-0">
          <span className="truncate">Avg Orders / Patron:</span>
          <span className="font-heading font-semibold text-ink shrink-0">{customerInsights.avgOrdersPerUser} purchases</span>
        </div>
      </div>
    </div>
  );
}
