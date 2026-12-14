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
  currency = '$',
  orderStatusCounts = {
    pending: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0,
    total: 0,
  },
  topProducts = [],
  lowStockProducts = [],
  customerInsights = {
    newUsers: 0,
    returningUsers: 0,
    repeatRate: 0,
    avgOrdersPerUser: 1.2,
    totalUsers: 0,
  },
  onQuickRestock,
}: OperationalInsightsSectionProps) {
  const totalOrders = orderStatusCounts.total || 1;
  const statusItems = [
    { label: 'Pending', count: orderStatusCounts.pending, color: 'bg-primary' },
    { label: 'Confirmed / Proc', count: orderStatusCounts.processing, color: 'bg-status-info' },
    { label: 'Shipped', count: orderStatusCounts.shipped, color: 'bg-neutral-700' },
    { label: 'Delivered', count: orderStatusCounts.delivered, color: 'bg-status-success' },
    { label: 'Cancelled', count: orderStatusCounts.cancelled, color: 'bg-status-danger' },
    { label: 'Returned', count: orderStatusCounts.returned, color: 'bg-status-warning' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
      {/* 1. Order Status Breakdown */}
      <div className="bg-white dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-850 p-4 sm:p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] flex flex-col justify-between overflow-hidden min-w-0 hover:shadow-[0_4px_16px_-2px_rgba(20,10,6,0.06)] transition-shadow">
        <div className="min-w-0">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-850 gap-2">
            <div className="min-w-0">
              <h3 className="font-serif text-sm font-medium text-neutral-950 dark:text-neutral-50 tracking-tight truncate">Fulfillment Pipeline</h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">Order cycle distribution</p>
            </div>
            <div className="p-1.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-850 text-primary rounded-md shrink-0">
              <Package className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {statusItems.map((item) => {
              const percent = Math.round((item.count / totalOrders) * 100);
              return (
                <div key={item.label} className="min-w-0">
                  <div className="flex justify-between text-xs mb-1 gap-1">
                    <span className="font-medium text-neutral-700 truncate">{item.label}</span>
                    <span className="text-neutral-500 font-mono text-[11px] shrink-0">
                      {item.count} ({percent}%)
                    </span>
                  </div>
                  <div className="w-full bg-neutral-100 h-1.5 rounded-full overflow-hidden">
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

        <div className="mt-4 pt-3 border-t border-neutral-200 flex items-center justify-between text-xs gap-1 min-w-0">
          <span className="text-neutral-500 text-[11px] truncate">Completion Rate:</span>
          <span className="font-semibold text-status-success shrink-0">
            {Math.round(((orderStatusCounts.delivered || 0) / totalOrders) * 100)}%
          </span>
        </div>
      </div>

      {/* 2. Top Products */}
      <div className="bg-white dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-850 p-4 sm:p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] flex flex-col justify-between overflow-hidden min-w-0 hover:shadow-[0_4px_16px_-2px_rgba(20,10,6,0.06)] transition-shadow">
        <div className="min-w-0">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-850 gap-2">
            <div className="min-w-0">
              <h3 className="font-serif text-sm font-medium text-neutral-950 dark:text-neutral-50 tracking-tight truncate">Signature Pieces</h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">Highest volume catalog items</p>
            </div>
            <div className="p-1.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-850 text-primary rounded-md shrink-0">
              <Award className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-3 divide-y divide-neutral-200 dark:divide-neutral-850">
            {topProducts.length === 0 ? (
              <p className="py-6 text-center text-xs text-neutral-500">No sales recorded yet</p>
            ) : (
              topProducts.slice(0, 4).map((p, idx) => {
                const imgUrl = getImageSrc(p.image);
                return (
                  <div key={p._id || idx} className="py-2.5 flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-neutral-50 border border-neutral-200 overflow-hidden shrink-0 flex items-center justify-center">
                      {imgUrl ? (
                        <img src={imgUrl} alt={p.name} className="w-full h-full object-cover" />
                      ) : (
                        <Package className="w-4 h-4 text-neutral-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-neutral-950 truncate font-serif" title={p.name}>
                        {p.name}
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {p.unitsSold || 0} units &bull; <span className="font-medium text-neutral-950">{currency}{(p.revenue || 0).toLocaleString()}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-medium px-1.5 sm:px-2 py-0.5 rounded-xs bg-neutral-50 border border-neutral-200 text-neutral-700">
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
          className="mt-3 pt-3 border-t border-neutral-200 text-[11px] font-semibold text-neutral-950 hover:text-primary flex items-center justify-between transition-colors min-w-0"
        >
          <span className="truncate">View Catalog Inventory</span>
          <ExternalLink className="w-3 h-3 shrink-0 ml-1" />
        </Link>
      </div>

      {/* 3. Low-Stock Alerts */}
      <div className="bg-white dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-850 p-4 sm:p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] flex flex-col justify-between overflow-hidden min-w-0 hover:shadow-[0_4px_16px_-2px_rgba(20,10,6,0.06)] transition-shadow">
        <div className="min-w-0">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-850 gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="font-serif text-sm font-medium text-neutral-950 dark:text-neutral-50 tracking-tight truncate">Inventory Watch</h3>
              {lowStockProducts.length > 0 && (
                <Badge variant="warning" size="sm">
                  {lowStockProducts.length} Alert{lowStockProducts.length > 1 ? 's' : ''}
                </Badge>
              )}
            </div>
            <div className="p-1.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-850 text-status-warning rounded-md shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-3 space-y-2.5">
            {lowStockProducts.length === 0 ? (
              <div className="py-8 text-center text-xs text-neutral-500 dark:text-neutral-400 flex flex-col items-center gap-1.5">
                <CheckCircle2 className="w-5 h-5 text-status-success" />
                <span className="font-medium text-neutral-950 dark:text-neutral-50">All catalog inventory healthy</span>
                <span className="text-[11px] text-neutral-400">No items below threshold (&le;15)</span>
              </div>
            ) : (
              lowStockProducts.slice(0, 4).map((p, idx) => (
                <div
                  key={p._id || idx}
                  className="p-2.5 rounded-md bg-neutral-50 dark:bg-neutral-975 border border-neutral-200 dark:border-neutral-850 flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-neutral-950 dark:text-neutral-50 truncate font-serif" title={p.name}>
                      {p.name}
                    </p>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                      {p.category} {p.subCategory ? `• ${p.subCategory}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 rounded-xs ${
                        (p.stock || 0) <= 5
                          ? 'bg-status-danger-bg dark:bg-status-danger-deep text-status-danger border border-status-danger-border dark:border-status-danger-deep'
                          : 'bg-status-warning-bg dark:bg-status-warning-deep text-status-warning border border-status-warning-border dark:border-status-warning-deep'
                      }`}
                    >
                      {p.stock || 0} left
                    </span>
                    <button
                      onClick={() => onQuickRestock && onQuickRestock(p)}
                      className="px-2 py-1 text-[10px] uppercase tracking-wider font-semibold bg-neutral-950 text-white dark:bg-neutral-50 dark:text-neutral-950 hover:bg-neutral-850 rounded-xs transition cursor-pointer"
                    >
                      Restock
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-neutral-200 dark:border-neutral-850 text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
          Alert threshold: &le; 15 units in atelier stock
        </div>
      </div>

      {/* 4. Customer Insights */}
      <div className="bg-white dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-850 p-4 sm:p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] flex flex-col justify-between overflow-hidden min-w-0 hover:shadow-[0_4px_16px_-2px_rgba(20,10,6,0.06)] transition-shadow">
        <div className="min-w-0">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-850 gap-2">
            <div className="min-w-0">
              <h3 className="font-serif text-sm font-medium text-neutral-950 dark:text-neutral-50 tracking-tight truncate">Client Loyalty</h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">Patron retention &amp; repeat purchases</p>
            </div>
            <div className="p-1.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-850 text-primary rounded-md shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div className="bg-neutral-50 dark:bg-neutral-975 p-3 rounded-md border border-neutral-200 dark:border-neutral-850">
              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-neutral-500 block truncate">
                Repeat Patron Rate
              </span>
              <div className="mt-1 flex items-baseline justify-between gap-1">
                <span className="font-serif text-2xl font-normal text-neutral-950">
                  {customerInsights.repeatRate || 0}%
                </span>
                <Badge variant="success" size="sm">
                  Optimal
                </Badge>
              </div>
              <p className="text-[10px] text-neutral-400 mt-0.5 truncate">High-end retail benchmark: ~28-35%</p>
            </div>

            <div className="min-w-0">
              <div className="flex justify-between text-xs text-neutral-700 mb-1.5 gap-1 min-w-0">
                <span className="flex items-center gap-1.5 truncate">
                  <span className="w-2 h-2 rounded-full bg-primary shrink-0"></span>
                  <span className="truncate">New ({customerInsights.newUsers})</span>
                </span>
                <span className="flex items-center gap-1.5 truncate">
                  <span className="w-2 h-2 rounded-full bg-neutral-950 shrink-0"></span>
                  <span className="truncate">Returning ({customerInsights.returningUsers})</span>
                </span>
              </div>
              <div className="w-full bg-neutral-100 h-1.5 rounded-full overflow-hidden flex">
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
                  className="bg-neutral-950 h-full"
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

        <div className="mt-4 pt-3 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500 gap-1 min-w-0">
          <span className="truncate">Avg Orders / Patron:</span>
          <span className="font-semibold text-neutral-950 shrink-0">{customerInsights.avgOrdersPerUser} purchases</span>
        </div>
      </div>
    </div>
  );
}
