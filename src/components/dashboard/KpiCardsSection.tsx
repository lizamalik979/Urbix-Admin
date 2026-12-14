'use client';

import React from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  IndianRupee, 
  ShoppingBag, 
  Receipt, 
  Percent, 
  Users 
} from 'lucide-react';
import type { DashboardMetrics } from '../../types/dashboard';

interface SparklineProps {
  data?: number[];
  height?: number;
  isPositive?: boolean;
}

/**
 * Reusable Mini Sparkline Component (Responsive & Contained)
 */
function Sparkline({ data = [], height = 32, isPositive = true }: SparklineProps) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const svgWidth = 100;
  
  // Internal padding so lines and strokes never bleed outside SVG boundaries
  const padX = 2;
  const padY = 3;
  const usableWidth = svgWidth - padX * 2;
  const usableHeight = height - padY * 2;
  
  const points = data.map((val, idx) => {
    const x = padX + (idx / (data.length - 1)) * usableWidth;
    const y = padY + usableHeight - ((val - min) / range) * usableHeight;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const pathD = `M ${points.join(' L ')}`;
  const areaD = `M ${points[0]} L ${points.join(' L ')} L ${svgWidth - padX},${height} L ${padX},${height} Z`;

  const strokeColor = isPositive ? 'var(--color-primary)' : 'var(--color-status-danger)';
  const gradId = `sparkline-grad-${Math.random().toString(36).substr(2, 9)}`;

  return (
    <svg 
      viewBox={`0 0 ${svgWidth} ${height}`} 
      className="w-16 sm:w-20 md:w-24 h-7 sm:h-8 overflow-hidden block shrink-0"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.25" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path d={pathD} fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Luxury Trend Badge
 */
interface TrendBadgeProps {
  /** null: nothing to compare with. */
  change?: number | null;
}

function TrendBadge({ change = null }: TrendBadgeProps) {
  if (change === null || !Number.isFinite(change)) {
    return (
      <span className="badge badge-neutral gap-1 px-2 py-0.5 text-[11px]" title="No previous-period data to compare with">
        —
      </span>
    );
  }
  const isPositive = change > 0;
  const isNegative = change < 0;
  const formattedVal = Math.abs(change).toFixed(1);

  if (isPositive) {
    return (
      <span className="badge badge-success gap-1 px-2 py-0.5 text-[11px]">
        <TrendingUp className="w-3 h-3" />
        +{formattedVal}%
      </span>
    );
  }

  if (isNegative) {
    return (
      <span className="badge badge-danger gap-1 px-2 py-0.5 text-[11px]">
        <TrendingDown className="w-3 h-3" />
        -{formattedVal}%
      </span>
    );
  }

  return (
    <span className="badge badge-neutral gap-1 px-2 py-0.5 text-[11px]">
      0.0%
    </span>
  );
}

export interface KpiCardsSectionProps {
  currency?: string;
  metrics?: Partial<DashboardMetrics>;
  compareWithPrevious?: boolean;
}

export default function KpiCardsSection({
  currency = '₹',
  metrics = {},
  compareWithPrevious = true,
}: KpiCardsSectionProps) {
  const {
    totalRevenue = 0,
    prevRevenue = 0,
    revenueChange = null,
    revenueSparkline = [],

    totalOrders = 0,
    prevOrders = 0,
    ordersChange = null,
    placedOrders = 0,
    processingOrders = 0,
    deliveredOrders = 0,

    aov = null,
    prevAov = null,
    aovChange = null,
    aovSparkline = [],

    conversionRate = null,
    prevConversionRate = null,
    conversionChange = null,
    totalVisits = null,

    totalUsers = 0,
    newUsers = 0,
    returningUsers = 0,
  } = metrics;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 2xl:grid-cols-5 gap-3.5 sm:gap-4">
      {/* 1. Total Revenue */}
      <div className="card card-hover p-4 sm:p-5 flex flex-col justify-between overflow-hidden min-w-0 xl:col-span-2 2xl:col-span-1">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="nav-label text-ink-muted truncate">
              Gross Revenue
            </span>
            <div className="p-1.5 sm:p-2 bg-canvas border border-border rounded-full text-primary shrink-0">
              <IndianRupee className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="stat-value text-2xl sm:text-[28px] tracking-[-0.02em] truncate">
              {currency}{totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-1.5 min-w-0 overflow-hidden">
            <div className="shrink-0">
              <TrendBadge change={revenueChange} />
            </div>
            <div className="shrink-0 overflow-hidden flex items-center justify-end">
              <Sparkline data={revenueSparkline} isPositive={(revenueChange ?? 0) >= 0} />
            </div>
          </div>
        </div>
        {compareWithPrevious && (
          <div className="mt-3.5 pt-3 border-t border-border text-xs font-body text-ink-muted flex justify-between items-center gap-1 min-w-0">
            <span className="truncate">vs. prev:</span>
            <span className="font-heading font-semibold text-ink shrink-0">
              {currency}{prevRevenue.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </div>
        )}
      </div>

      {/* 2. Total Orders */}
      <div className="card card-hover p-4 sm:p-5 flex flex-col justify-between overflow-hidden min-w-0 xl:col-span-2 2xl:col-span-1">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="nav-label text-ink-muted truncate">
              Total Orders
            </span>
            <div className="p-1.5 sm:p-2 bg-canvas border border-border rounded-full text-ink shrink-0">
              <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="stat-value text-2xl sm:text-[28px] tracking-[-0.02em] truncate">
              {totalOrders.toLocaleString()}
            </p>
            <div className="shrink-0">
              <TrendBadge change={ordersChange} />
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1 sm:gap-1.5 flex-wrap min-w-0">
            <span className="badge badge-warning px-2 py-0.5 text-[10px] shrink-0">
              {placedOrders} Placed
            </span>
            <span className="badge badge-info px-2 py-0.5 text-[10px] shrink-0">
              {processingOrders} Proc
            </span>
            <span className="badge badge-success px-2 py-0.5 text-[10px] shrink-0">
              {deliveredOrders} Deliv
            </span>
          </div>
        </div>
        {compareWithPrevious && (
          <div className="mt-3.5 pt-3 border-t border-border text-xs font-body text-ink-muted flex justify-between items-center gap-1 min-w-0">
            <span className="truncate">Prev period:</span>
            <span className="font-heading font-semibold text-ink shrink-0">{prevOrders} orders</span>
          </div>
        )}
      </div>

      {/* 3. Average Order Value (AOV) */}
      <div className="card card-hover p-4 sm:p-5 flex flex-col justify-between overflow-hidden min-w-0 xl:col-span-2 2xl:col-span-1">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="nav-label text-ink-muted truncate">
              Average Order Value
            </span>
            <div className="p-1.5 sm:p-2 bg-canvas border border-border rounded-full text-primary shrink-0">
              <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="stat-value text-2xl sm:text-[28px] tracking-[-0.02em] truncate">
              {aov === null ? '—' : `${currency}${aov.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-1.5 min-w-0 overflow-hidden">
            <div className="shrink-0">
              <TrendBadge change={aovChange} />
            </div>
            <div className="shrink-0 overflow-hidden flex items-center justify-end">
              <Sparkline data={aovSparkline} isPositive={(aovChange ?? 0) >= 0} />
            </div>
          </div>
        </div>
        {compareWithPrevious && (
          <div className="mt-3.5 pt-3 border-t border-border text-xs font-body text-ink-muted flex justify-between items-center gap-1 min-w-0">
            <span className="truncate">Prev AOV:</span>
            <span className="font-heading font-semibold text-ink shrink-0">
              {prevAov === null ? '—' : `${currency}${prevAov.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`}
            </span>
          </div>
        )}
      </div>

      {/* 4. Conversion Rate */}
      <div className="card card-hover p-4 sm:p-5 flex flex-col justify-between overflow-hidden min-w-0 xl:col-span-3 2xl:col-span-1">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="nav-label text-ink-muted truncate">
              Conversion Rate
            </span>
            <div className="p-1.5 sm:p-2 bg-canvas border border-border rounded-full text-ink shrink-0">
              <Percent className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="stat-value text-2xl sm:text-[28px] tracking-[-0.02em] truncate">
              {conversionRate === null ? '—' : `${conversionRate.toFixed(2)}%`}
            </p>
            <div className="shrink-0">
              <TrendBadge change={conversionChange} />
            </div>
          </div>
          <p className="mt-3 text-xs font-body text-ink-muted truncate">
            {totalVisits === null ? (
              'Store visits are not tracked yet'
            ) : (
              <>From <span className="font-heading font-semibold text-ink">{totalVisits.toLocaleString()}</span> boutique visits</>
            )}
          </p>
        </div>
        {compareWithPrevious && (
          <div className="mt-3.5 pt-3 border-t border-border text-xs font-body text-ink-muted flex justify-between items-center gap-1 min-w-0">
            <span className="truncate">Prev rate:</span>
            <span className="font-heading font-semibold text-ink shrink-0">{prevConversionRate === null ? '—' : `${prevConversionRate.toFixed(2)}%`}</span>
          </div>
        )}
      </div>

      {/* 5. Registered Customers */}
      <div className="card card-hover p-4 sm:p-5 flex flex-col justify-between overflow-hidden min-w-0 sm:col-span-2 xl:col-span-3 2xl:col-span-1">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="nav-label text-ink-muted truncate">
              Curated Clients
            </span>
            <div className="p-1.5 sm:p-2 bg-canvas border border-border rounded-full text-primary shrink-0">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="stat-value text-2xl sm:text-[28px] tracking-[-0.02em] truncate">
              {totalUsers.toLocaleString()}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs font-body gap-1 min-w-0">
            <div className="flex items-center gap-1 truncate">
              <span className="w-2 h-2 rounded-full bg-primary shrink-0"></span>
              <span className="text-ink-muted text-[11px]">New:</span>
              <span className="font-heading font-semibold text-ink">{newUsers}</span>
            </div>
            <div className="flex items-center gap-1 truncate">
              <span className="w-2 h-2 rounded-full bg-amber shrink-0"></span>
              <span className="text-ink-muted text-[11px]">Returning:</span>
              <span className="font-heading font-semibold text-ink">{returningUsers}</span>
            </div>
          </div>
        </div>
        <div className="mt-3.5 pt-3 border-t border-border">
          <div className="w-full bg-canvas-muted h-1.5 rounded-full overflow-hidden flex">
            <div 
              className="bg-primary h-full transition-all" 
              style={{ width: `${totalUsers > 0 ? (newUsers / totalUsers) * 100 : 50}%` }}
              title={`New clients: ${newUsers}`}
            />
            <div 
              className="bg-amber h-full transition-all" 
              style={{ width: `${totalUsers > 0 ? (returningUsers / totalUsers) * 100 : 50}%` }}
              title={`Returning clients: ${returningUsers}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
