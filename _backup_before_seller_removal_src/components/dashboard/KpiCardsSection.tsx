'use client';

import React from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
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
function Sparkline({ data = [20, 25, 22, 30, 28, 35, 42], height = 32, isPositive = true }: SparklineProps) {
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
  change?: number;
}

function TrendBadge({ change = 0 }: TrendBadgeProps) {
  const isPositive = change > 0;
  const isNegative = change < 0;
  const formattedVal = Math.abs(change).toFixed(1);

  if (isPositive) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs text-[11px] font-medium bg-status-success-bg text-status-success border border-status-success-border">
        <TrendingUp className="w-3 h-3 text-status-success" />
        +{formattedVal}%
      </span>
    );
  }

  if (isNegative) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs text-[11px] font-medium bg-status-danger-bg text-status-danger border border-status-danger-border">
        <TrendingDown className="w-3 h-3 text-status-danger" />
        -{formattedVal}%
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs text-[11px] font-medium bg-neutral-50 text-neutral-500 border border-neutral-200">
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
  currency = '$',
  metrics = {},
  compareWithPrevious = true,
}: KpiCardsSectionProps) {
  const {
    totalRevenue = 0,
    prevRevenue = 0,
    revenueChange = 0,
    revenueSparkline = [30, 42, 38, 55, 48, 62, 70],

    totalOrders = 0,
    prevOrders = 0,
    ordersChange = 0,
    pendingOrders = 0,
    processingOrders = 0,
    deliveredOrders = 0,

    aov = 0,
    prevAov = 0,
    aovChange = 0,
    aovSparkline = [85, 88, 92, 90, 94, 98, 102],

    conversionRate = 3.65,
    prevConversionRate = 3.1,
    conversionChange = 0,
    totalVisits = 0,

    totalUsers = 0,
    newUsers = 0,
    returningUsers = 0,
  } = metrics;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4">
      {/* 1. Total Revenue */}
      <div className="bg-white rounded-xl border border-neutral-200 p-4 sm:p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] flex flex-col justify-between overflow-hidden min-w-0 hover:shadow-[0_4px_16px_-2px_rgba(20,10,6,0.06)] transition-shadow">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 truncate">
              Gross Revenue
            </span>
            <div className="p-1.5 sm:p-2 bg-neutral-50 border border-neutral-200 rounded-lg text-primary shrink-0">
              <DollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="font-serif text-xl sm:text-2xl font-normal tracking-tight text-neutral-950 truncate">
              {currency}{totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-1.5 min-w-0 overflow-hidden">
            <div className="shrink-0">
              <TrendBadge change={revenueChange} />
            </div>
            <div className="shrink-0 overflow-hidden flex items-center justify-end">
              <Sparkline data={revenueSparkline} isPositive={revenueChange >= 0} />
            </div>
          </div>
        </div>
        {compareWithPrevious && (
          <div className="mt-3.5 pt-3 border-t border-neutral-200 text-[11px] text-neutral-500 flex justify-between items-center gap-1 min-w-0">
            <span className="truncate">vs. prev:</span>
            <span className="font-medium text-neutral-950 shrink-0">
              {currency}{prevRevenue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </div>
        )}
      </div>

      {/* 2. Total Orders */}
      <div className="bg-white rounded-xl border border-neutral-200 p-4 sm:p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] flex flex-col justify-between overflow-hidden min-w-0 hover:shadow-[0_4px_16px_-2px_rgba(20,10,6,0.06)] transition-shadow">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 truncate">
              Total Orders
            </span>
            <div className="p-1.5 sm:p-2 bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-950 shrink-0">
              <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="font-serif text-xl sm:text-2xl font-normal tracking-tight text-neutral-950 truncate">
              {totalOrders.toLocaleString()}
            </p>
            <div className="shrink-0">
              <TrendBadge change={ordersChange} />
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1 sm:gap-1.5 flex-wrap min-w-0">
            <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-xs text-[10px] font-medium bg-status-warning-bg text-status-warning border border-status-warning-border shrink-0">
              {pendingOrders} Pending
            </span>
            <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-xs text-[10px] font-medium bg-status-info-bg text-status-info border border-status-info-border shrink-0">
              {processingOrders} Proc
            </span>
            <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-xs text-[10px] font-medium bg-status-success-bg text-status-success border border-status-success-border shrink-0">
              {deliveredOrders} Deliv
            </span>
          </div>
        </div>
        {compareWithPrevious && (
          <div className="mt-3.5 pt-3 border-t border-neutral-200 text-[11px] text-neutral-500 flex justify-between items-center gap-1 min-w-0">
            <span className="truncate">Prev period:</span>
            <span className="font-medium text-neutral-950 shrink-0">{prevOrders} orders</span>
          </div>
        )}
      </div>

      {/* 3. Average Order Value (AOV) */}
      <div className="bg-white rounded-xl border border-neutral-200 p-4 sm:p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] flex flex-col justify-between overflow-hidden min-w-0 hover:shadow-[0_4px_16px_-2px_rgba(20,10,6,0.06)] transition-shadow">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 truncate">
              Average Order Value
            </span>
            <div className="p-1.5 sm:p-2 bg-neutral-50 border border-neutral-200 rounded-lg text-primary shrink-0">
              <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="font-serif text-xl sm:text-2xl font-normal tracking-tight text-neutral-950 truncate">
              {currency}{aov.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-1.5 min-w-0 overflow-hidden">
            <div className="shrink-0">
              <TrendBadge change={aovChange} />
            </div>
            <div className="shrink-0 overflow-hidden flex items-center justify-end">
              <Sparkline data={aovSparkline} isPositive={aovChange >= 0} />
            </div>
          </div>
        </div>
        {compareWithPrevious && (
          <div className="mt-3.5 pt-3 border-t border-neutral-200 text-[11px] text-neutral-500 flex justify-between items-center gap-1 min-w-0">
            <span className="truncate">Prev AOV:</span>
            <span className="font-medium text-neutral-950 shrink-0">
              {currency}{prevAov.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            </span>
          </div>
        )}
      </div>

      {/* 4. Conversion Rate */}
      <div className="bg-white rounded-xl border border-neutral-200 p-4 sm:p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] flex flex-col justify-between overflow-hidden min-w-0 hover:shadow-[0_4px_16px_-2px_rgba(20,10,6,0.06)] transition-shadow">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 truncate">
              Conversion Rate
            </span>
            <div className="p-1.5 sm:p-2 bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-950 shrink-0">
              <Percent className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="font-serif text-xl sm:text-2xl font-normal tracking-tight text-neutral-950 truncate">
              {conversionRate.toFixed(2)}%
            </p>
            <div className="shrink-0">
              <TrendBadge change={conversionChange} />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-neutral-500 truncate">
            From <span className="font-medium text-neutral-950">{totalVisits.toLocaleString()}</span> boutique visits
          </p>
        </div>
        {compareWithPrevious && (
          <div className="mt-3.5 pt-3 border-t border-neutral-200 text-[11px] text-neutral-500 flex justify-between items-center gap-1 min-w-0">
            <span className="truncate">Prev rate:</span>
            <span className="font-medium text-neutral-950 shrink-0">{prevConversionRate.toFixed(2)}%</span>
          </div>
        )}
      </div>

      {/* 5. Registered Customers */}
      <div className="bg-white rounded-xl border border-neutral-200 p-4 sm:p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] flex flex-col justify-between overflow-hidden min-w-0 hover:shadow-[0_4px_16px_-2px_rgba(20,10,6,0.06)] transition-shadow">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 truncate">
              Curated Clients
            </span>
            <div className="p-1.5 sm:p-2 bg-neutral-50 border border-neutral-200 rounded-lg text-primary shrink-0">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2 min-w-0">
            <p className="font-serif text-xl sm:text-2xl font-normal tracking-tight text-neutral-950 truncate">
              {totalUsers.toLocaleString()}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs gap-1 min-w-0">
            <div className="flex items-center gap-1 truncate">
              <span className="w-2 h-2 rounded-full bg-primary shrink-0"></span>
              <span className="text-neutral-500 text-[11px]">New:</span>
              <span className="font-semibold text-neutral-950">{newUsers}</span>
            </div>
            <div className="flex items-center gap-1 truncate">
              <span className="w-2 h-2 rounded-full bg-neutral-950 shrink-0"></span>
              <span className="text-neutral-500 text-[11px]">Returning:</span>
              <span className="font-semibold text-neutral-950">{returningUsers}</span>
            </div>
          </div>
        </div>
        <div className="mt-3.5 pt-3 border-t border-neutral-200">
          <div className="w-full bg-neutral-100 h-1.5 rounded-full overflow-hidden flex">
            <div 
              className="bg-primary h-full transition-all" 
              style={{ width: `${totalUsers > 0 ? (newUsers / totalUsers) * 100 : 50}%` }}
              title={`New clients: ${newUsers}`}
            />
            <div 
              className="bg-neutral-950 h-full transition-all" 
              style={{ width: `${totalUsers > 0 ? (returningUsers / totalUsers) * 100 : 50}%` }}
              title={`Returning clients: ${returningUsers}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
