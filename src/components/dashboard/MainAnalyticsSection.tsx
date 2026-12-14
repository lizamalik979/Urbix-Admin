'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  CreditCard, 
} from 'lucide-react';
import type { ChartDataPoint, ChartTimeframe, PaymentBreakdown } from '../../types/dashboard';

type PaymentSlice = 'razorpay' | 'cod';

export interface MainAnalyticsSectionProps {
  currency?: string;
  timeframe?: ChartTimeframe;
  setTimeframe: (timeframe: ChartTimeframe) => void;
  chartData?: ChartDataPoint[];
  paymentData?: PaymentBreakdown;
}

export default function MainAnalyticsSection({
  currency = '₹',
  timeframe = 'daily',
  setTimeframe,
  chartData = [],
  paymentData = {
    razorpay: { count: 0, amount: 0, percent: 0 },
    cod: { count: 0, amount: 0, percent: 0 },
    stripe: { count: 0, amount: 0, percent: 0 },
    total: 0,
    totalAmount: 0,
  },
}: MainAnalyticsSectionProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [hoveredSlice, setHoveredSlice] = useState<PaymentSlice | null>(null);

  // No made-up points: an empty chart is drawn as empty
  const activeChartData = useMemo((): ChartDataPoint[] => chartData || [], [chartData]);

  // Dual-Axis Chart Math
  const maxRevenue = useMemo(() => {
    const max = Math.max(...activeChartData.map((d) => d.revenue), 100);
    return Math.ceil(max * 1.15);
  }, [activeChartData]);

  const maxOrders = useMemo(() => {
    const max = Math.max(...activeChartData.map((d) => d.orders), 5);
    return Math.ceil(max * 1.2);
  }, [activeChartData]);

  // Narrow containers (phones) draw the chart at ~1:1 scale so axis labels stay legible
  // instead of shrinking the 640-unit canvas to a third of its size.
  const chartBoxRef = useRef<HTMLDivElement>(null);
  const [chartBoxWidth, setChartBoxWidth] = useState(640);
  useEffect(() => {
    const el = chartBoxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setChartBoxWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const compactChart = chartBoxWidth > 0 && chartBoxWidth < 560;

  const svgWidth = compactChart ? Math.max(Math.round(chartBoxWidth), 240) : 640;
  const svgHeight = compactChart ? 220 : 260;
  const paddingLeft = compactChart ? 46 : 55;
  const paddingRight = compactChart ? 28 : 45;
  const paddingTop = 25;
  const paddingBottom = 40;
  const plotWidth = svgWidth - paddingLeft - paddingRight;
  const plotHeight = svgHeight - paddingTop - paddingBottom;

  const points = useMemo(() => {
    return activeChartData.map((item, idx) => {
      const x = paddingLeft + (idx / Math.max(activeChartData.length - 1, 1)) * plotWidth;
      const yRev = paddingTop + plotHeight - (item.revenue / maxRevenue) * plotHeight;
      const yOrd = paddingTop + plotHeight - (item.orders / maxOrders) * plotHeight;
      const barHeight = (item.orders / maxOrders) * plotHeight;
      return {
        ...item,
        x,
        yRev,
        yOrd,
        barHeight,
        barY: paddingTop + plotHeight - barHeight,
      };
    });
  }, [activeChartData, maxRevenue, maxOrders, plotWidth, plotHeight, paddingLeft, paddingTop]);

  const linePath = useMemo(() => {
    if (points.length === 0) return '';
    return points.reduce((acc, pt, idx, arr) => {
      if (idx === 0) return `M ${pt.x},${pt.yRev}`;
      const prev = arr[idx - 1];
      const cx1 = prev.x + (pt.x - prev.x) / 2;
      const cy1 = prev.yRev;
      const cx2 = prev.x + (pt.x - prev.x) / 2;
      const cy2 = pt.yRev;
      return `${acc} C ${cx1},${cy1} ${cx2},${cy2} ${pt.x},${pt.yRev}`;
    }, '');
  }, [points]);

  const areaPath = useMemo(() => {
    if (points.length === 0) return '';
    const firstX = points[0].x;
    const lastX = points[points.length - 1].x;
    const bottomY = paddingTop + plotHeight;
    return `${linePath} L ${lastX},${bottomY} L ${firstX},${bottomY} Z`;
  }, [linePath, points, plotHeight, paddingTop]);

  // Show every Nth x-axis label when they would otherwise collide
  const labelStep = useMemo(() => {
    if (points.length < 2) return 1;
    const longest = Math.max(...points.map((p) => String(p.label).length));
    const needed = longest * 6 + 10;
    const available = plotWidth / (points.length - 1);
    return Math.max(1, Math.ceil(needed / available));
  }, [points, plotWidth]);

  const peakItem = useMemo(() => {
    if (points.length === 0) return null;
    return [...points].sort((a, b) => b.revenue - a.revenue)[0];
  }, [points]);

  // Donut Chart Math
  const donutRadius = 70;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const razorpayPercent = paymentData.razorpay?.percent || 0;
  const codPercent = paymentData.cod?.percent || 0;
  
  const razorpayStroke = (razorpayPercent / 100) * donutCircumference;
  const codStroke = (codPercent / 100) * donutCircumference;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* 1. Main Dual-Axis Chart */}
      <div className="xl:col-span-8 card p-5 sm:p-6 flex flex-col overflow-hidden min-w-0">
        {/* Chart Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 className="text-h4">
                Revenue &amp; Velocity Dynamics
              </h2>
              <span className="badge badge-primary px-2 py-0.5 text-[10px] uppercase tracking-wider">
                Dual-Axis
              </span>
            </div>
            <p className="text-body-sm mt-0.5">
              Champagne area curve tracks gross revenue while columns plot order count
            </p>
          </div>

          {/* Timeframe Toggles */}
          <div className="segmented self-start sm:self-auto sm:shrink-0">
            {(['daily', 'weekly', 'monthly'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTimeframe(t)}
                className={`segmented-item px-3.5 py-1.5 text-[13px] capitalize ${
                  timeframe === t
                    ? 'segmented-item-active'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Legend and Highlights */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs font-body">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block"></span>
              <span className="font-medium text-ink-secondary">Revenue ({currency})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-amber inline-block"></span>
              <span className="font-medium text-ink-secondary">Orders (Units)</span>
            </div>
          </div>
          {peakItem && (
            <div className="text-xs text-ink-muted flex flex-wrap items-center gap-1">
              <span>Peak:</span>
              <strong className="text-ink font-semibold">{peakItem.label}</strong>
              <span className="font-heading font-semibold text-primary">({currency}{peakItem.revenue.toLocaleString('en-IN')})</span>
            </div>
          )}
        </div>

        {/* SVG Interactive Dual-Axis Area & Bar Chart */}
        <div ref={chartBoxRef} className="relative w-full my-auto overflow-hidden select-none">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto overflow-hidden block"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <defs>
              <linearGradient id="revenueGradLuxury" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.25" />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Background Grid Horizontal Lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
              const y = paddingTop + plotHeight * ratio;
              const revVal = Math.round(maxRevenue * (1 - ratio));
              const ordVal = Math.round(maxOrders * (1 - ratio));
              return (
                <g key={i}>
                  <line
                    x1={paddingLeft}
                    y1={y}
                    x2={svgWidth - paddingRight}
                    y2={y}
                    stroke="var(--color-border)"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  {/* Left Axis: Revenue */}
                  <text
                    x={paddingLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="text-[9px] fill-ink-muted font-body tabular-nums"
                  >
                    {currency}{revVal >= 1000 ? `${(revVal / 1000).toFixed(1)}k` : revVal}
                  </text>
                  {/* Right Axis: Orders */}
                  <text
                    x={svgWidth - paddingRight + 8}
                    y={y + 3.5}
                    textAnchor="start"
                    className="text-[9px] fill-ink-faint font-body tabular-nums"
                  >
                    {ordVal}
                  </text>
                </g>
              );
            })}

            {/* Orders Secondary Axis: Vertical Bars */}
            {points.map((pt, idx) => {
              const barWidth = Math.max(Math.min(plotWidth / points.length - 8, 24), 10);
              const isHovered = hoveredIndex === idx;
              return (
                <rect
                  key={`bar-${idx}`}
                  x={pt.x - barWidth / 2}
                  y={pt.barY}
                  width={barWidth}
                  height={Math.max(pt.barHeight, 2)}
                  rx="2"
                  className={`transition-all duration-200 cursor-pointer ${
                    isHovered
                      ? 'fill-amber opacity-90'
                      : 'fill-amber opacity-35 hover:opacity-60'
                  }`}
                  onMouseEnter={() => setHoveredIndex(idx)}
                />
              );
            })}

            {/* Revenue Primary Axis: Area Fill & Curved Line */}
            <path d={areaPath} fill="url(#revenueGradLuxury)" />
            <path
              d={linePath}
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Interactive Circles & Trigger Areas */}
            {points.map((pt, idx) => {
              const isHovered = hoveredIndex === idx;
              return (
                <g key={`pt-${idx}`}>
                  <rect
                    x={pt.x - plotWidth / points.length / 2}
                    y={paddingTop}
                    width={plotWidth / points.length}
                    height={plotHeight}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(idx)}
                  />

                  {isHovered && (
                    <line
                      x1={pt.x}
                      y1={paddingTop}
                      x2={pt.x}
                      y2={paddingTop + plotHeight}
                      stroke="var(--color-primary)"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  )}

                  <circle
                    cx={pt.x}
                    cy={pt.yRev}
                    r={isHovered ? 5 : 2.5}
                    className={`transition-all ${
                      isHovered
                        ? 'fill-surface stroke-primary stroke-2'
                        : 'fill-primary'
                    }`}
                  />

                  {(idx % labelStep === 0 || isHovered) && (
                  <text
                    x={pt.x}
                    y={svgHeight - 12}
                    textAnchor="middle"
                    className={`text-[10px] font-body ${
                      isHovered ? 'fill-ink font-bold' : 'fill-ink-muted'
                    }`}
                  >
                    {pt.label}
                  </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Floating Interactive Tooltip with Boundary Clamping */}
          {hoveredIndex !== null && points[hoveredIndex] && (() => {
            const leftPct = (points[hoveredIndex].x / svgWidth) * 100;
            const clampX = leftPct < 15 ? 'translate-x-0' : leftPct > 85 ? '-translate-x-full' : '-translate-x-1/2';
            return (
              <div
                className={`absolute z-20 pointer-events-none bg-tertiary text-tertiary-foreground px-3 py-2.5 rounded-lg shadow-luxury-lg text-xs font-body space-y-1 transform ${clampX} -translate-y-full transition-all duration-75 border border-border-dark`}
                style={{
                  left: `${leftPct}%`,
                  top: `${(points[hoveredIndex].yRev / svgHeight) * 100 - 4}%`,
                }}
              >
                <p className="font-heading font-semibold border-b border-border-dark pb-1 text-[11px] tracking-wide">
                  {points[hoveredIndex].label}
                </p>
                <div className="flex items-center justify-between gap-4 pt-0.5">
                  <span className="text-primary-300 font-medium">Revenue:</span>
                  <span className="font-heading font-semibold">
                    {currency}{points[hoveredIndex].revenue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-white/60 font-medium">Orders:</span>
                  <span className="font-heading font-semibold">{points[hoveredIndex].orders} units</span>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* 2. Payment Methods Donut Chart */}
      <div className="xl:col-span-4 card p-5 sm:p-6 flex flex-col justify-between overflow-hidden min-w-0">
        <div>
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-border">
            <div className="min-w-0">
              <h2 className="text-h4">Payment Settlement</h2>
              <p className="text-body-sm mt-0.5">Distribution by transaction channel</p>
            </div>
            <div className="p-2 bg-canvas border border-border rounded-full text-primary shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>

          {/* Donut SVG Presentation */}
          <div className="relative flex items-center justify-center my-4 sm:my-5 overflow-hidden">
            <svg width="160" height="160" viewBox="0 0 180 180" className="transform -rotate-90 block shrink-0">
              <circle
                cx="90"
                cy="90"
                r={donutRadius}
                fill="none"
                stroke="var(--color-canvas-muted)"
                strokeWidth="16"
              />

              {/* Razorpay Arc (Online) */}
              <circle
                cx="90"
                cy="90"
                r={donutRadius}
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="16"
                strokeDasharray={`${razorpayStroke} ${donutCircumference}`}
                strokeDashoffset="0"
                strokeLinecap="round"
                className="transition-all duration-700 cursor-pointer hover:stroke-primary-700"
                onMouseEnter={() => setHoveredSlice('razorpay')}
                onMouseLeave={() => setHoveredSlice(null)}
              />

              {/* Cash on Delivery Arc (COD) */}
              <circle
                cx="90"
                cy="90"
                r={donutRadius}
                fill="none"
                stroke="var(--color-amber)"
                strokeWidth="16"
                strokeDasharray={`${codStroke} ${donutCircumference}`}
                strokeDashoffset={-razorpayStroke}
                strokeLinecap="round"
                className="transition-all duration-700 cursor-pointer hover:stroke-brown"
                onMouseEnter={() => setHoveredSlice('cod')}
                onMouseLeave={() => setHoveredSlice(null)}
              />
            </svg>

            {/* Donut Inner Hole Text */}
            <div className="absolute text-center select-none pointer-events-none">
              <span className="text-[10px] font-body font-bold uppercase text-ink-muted block tracking-[0.16em]">
                Volume
              </span>
              <span className="font-heading text-[28px] font-semibold text-ink block leading-tight">
                {paymentData.total}
              </span>
              <span className="font-heading text-xs font-semibold text-primary block">
                {currency}{paymentData.totalAmount ? paymentData.totalAmount.toLocaleString('en-IN') : '0'}
              </span>
            </div>
          </div>
        </div>

        {/* Breakdown Items List */}
        <div className="space-y-2.5 pt-4 border-t border-border">
          {/* Razorpay */}
          <div
            className={`px-4 py-3 rounded-lg border transition ${
              hoveredSlice === 'razorpay'
                ? 'bg-primary/8 border-primary/40'
                : 'bg-canvas border-border hover:bg-canvas-muted'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-primary shrink-0"></span>
                <span className="text-[13px] font-semibold font-body text-ink">Razorpay (Digital Gateway)</span>
              </div>
              <span className="font-heading text-sm font-semibold text-ink shrink-0">{razorpayPercent}%</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3 text-xs font-body text-ink-muted">
              <span>{paymentData.razorpay?.count || 0} orders</span>
              <span className="font-heading font-semibold text-ink">
                {currency}{(paymentData.razorpay?.amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Cash on Delivery (COD) */}
          <div
            className={`px-4 py-3 rounded-lg border transition ${
              hoveredSlice === 'cod'
                ? 'bg-amber/10 border-amber/50'
                : 'bg-canvas border-border hover:bg-canvas-muted'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-amber shrink-0"></span>
                <span className="text-[13px] font-semibold font-body text-ink">Cash on Delivery (Concierge)</span>
              </div>
              <span className="font-heading text-sm font-semibold text-ink shrink-0">{codPercent}%</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3 text-xs font-body text-ink-muted">
              <span>{paymentData.cod?.count || 0} orders</span>
              <span className="font-heading font-semibold text-ink">
                {currency}{(paymentData.cod?.amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
