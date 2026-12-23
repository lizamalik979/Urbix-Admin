'use client';

import React, { use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { useAdminAuth } from '../../../../context/AdminAuthContext';
import { Skeleton } from '../../../../components/ui';
import type { ApiError } from '../../../../types';
import type { MarketingRange, MarketingReport } from '../../../../types/marketing';
import {
  BarList,
  ColumnChart,
  FunnelChart,
  Meter,
  SegmentedBar,
  Sparkline,
  TrendChart,
} from '../../../../components/marketing/MarketingCharts';
import {
  MARKETING_RANGES,
  WEEKDAYS,
  WEEKDAYS_LONG,
  bucketLabel,
  compactNumber,
  hourLabel,
  money,
  parseRange,
  pctChange,
  rate,
} from '../../../../lib/marketingReport';

// ---- Data: one request per product + range, cached for a minute in memory, prefetchable ----

const FRESH_MS = 60_000;
const cache = new Map<string, { data: MarketingReport; at: number }>();
const inFlight = new Map<string, Promise<MarketingReport>>();

interface ReportResponse {
  success: boolean;
  message?: string;
  data: MarketingReport;
}

function loadReport(
  backendUrl: string,
  token: string,
  productId: string,
  range: MarketingRange,
  { refresh = false, signal }: { refresh?: boolean; signal?: AbortSignal } = {},
): Promise<MarketingReport> {
  const key = `${productId}:${range}`;
  const hit = cache.get(key);
  if (!refresh && hit && Date.now() - hit.at < FRESH_MS) return Promise.resolve(hit.data);
  const pending = !refresh && inFlight.get(key);
  if (pending) return pending;

  const promise = axios
    .get<ReportResponse>(`${backendUrl}/api/v1/product/${productId}/marketing`, {
      params: { range, ...(refresh ? { refresh: 1 } : {}) },
      headers: token ? { token } : {},
      signal,
    })
    .then((res) => {
      if (!res.data.success) throw new Error(res.data.message || 'Failed to load the marketing report');
      cache.set(key, { data: res.data.data, at: Date.now() });
      return res.data.data;
    })
    .finally(() => {
      if (inFlight.get(key) === promise) inFlight.delete(key);
    });
  inFlight.set(key, promise);
  return promise;
}

function useMarketingReport(productId: string, range: MarketingRange) {
  const { token, backendUrl } = useAdminAuth();
  const [data, setData] = useState<MarketingReport | null>(() => cache.get(`${productId}:${range}`)?.data ?? null);
  const [loading, setLoading] = useState(!data);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(
    (refresh: boolean) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLoading(true);
      setError(null);
      loadReport(backendUrl, token, productId, range, { refresh, signal: ctrl.signal })
        .then((report) => {
          if (!ctrl.signal.aborted) setData(report);
        })
        .catch((err) => {
          if (ctrl.signal.aborted || axios.isCancel(err)) return;
          const e = err as ApiError;
          setError(e.response?.data?.message || e.message || 'Failed to load the marketing report');
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    },
    [backendUrl, token, productId, range],
  );

  useEffect(() => {
    run(false);
    return () => abortRef.current?.abort();
  }, [run]);

  const prefetch = useCallback(
    (r: MarketingRange) => {
      loadReport(backendUrl, token, productId, r).catch(() => {});
    },
    [backendUrl, token, productId],
  );

  return { data, loading, error, refresh: () => run(true), prefetch };
}

// ---- Page ----

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ range?: string }>;
}

type TrendMetric = 'revenue' | 'units' | 'orders';

export default function ProductMarketingReportPage({ params, searchParams }: PageProps) {
  const { id: productId } = use(params);
  const initialRange = parseRange(use(searchParams).range);
  const { currency = '₹' } = useAdminAuth();

  const [range, setRange] = useState<MarketingRange>(initialRange);
  const [metric, setMetric] = useState<TrendMetric>('revenue');
  const [region, setRegion] = useState<'states' | 'cities'>('states');
  const { data, loading, error, refresh, prefetch } = useMarketingReport(productId, range);

  const changeRange = (r: MarketingRange) => {
    setRange(r);
    window.history.replaceState(null, '', `?range=${r}`);
  };


  if (!data) {
    if (error) {
      return (
        <div className="card p-10 text-center max-w-lg mx-auto space-y-3">
          <p className="text-h4">Couldn&apos;t load the marketing report</p>
          <p className="text-xs text-ink-muted">{error}</p>
          <button type="button" className="btn btn-sm btn-primary" onClick={refresh}>
            Try again
          </button>
        </div>
      );
    }
    return <ReportSkeleton />;
  }

  const cur = data.kpis.current;
  const prev = data.kpis.previous;
  const rangeInfo = MARKETING_RANGES.find((r) => r.value === data.range)!;
  const conversion = rate(cur.paidOrders, cur.checkouts);
  const prevConversion = prev ? rate(prev.paidOrders, prev.checkouts) : null;
  const money0 = (n: number) => money(n, currency);
  const trendFormat: Record<TrendMetric, (v: number) => string> = {
    revenue: money0,
    units: (v) => `${v.toLocaleString('en-IN')} units`,
    orders: (v) => `${v.toLocaleString('en-IN')} orders`,
  };
  const points = data.series.map((p) => ({
    label: bucketLabel(p.key, data.period.bucket),
    longLabel: bucketLabel(p.key, data.period.bucket, true),
    value: p[metric],
  }));
  const spark = (k: TrendMetric) => data.series.slice(-12).map((p) => p[k]);
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const regionRows = data.geography[region];
  const totalRegionRevenue = cur.revenue || 1;

  return (
    <div data-print-report className="pb-16 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3" data-print-hide>
        <Link href="/list" className="btn btn-sm btn-ghost -ml-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Products
        </Link>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-sm btn-ghost" onClick={refresh} disabled={loading} title="Reload with the latest data">
            <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => {
              // Print every recommendation, not just the first few
              document.querySelectorAll<HTMLDetailsElement>('[data-print-report] details:not([data-print-hide])').forEach((d) => (d.open = true));
              window.print();
            }}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Print / PDF
          </button>
        </div>
      </div>

      <div className="card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {data.product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.product.image} alt="" className="w-14 h-14 rounded-lg object-cover border border-border shrink-0" />
          ) : (
            <div className="w-14 h-14 rounded-lg bg-canvas-muted border border-border shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <p className="text-overline text-ink-muted">Marketing analysis report</p>
            <h1 className="text-h3 [overflow-wrap:anywhere]">{data.product.name}</h1>
            <p className="text-xs text-ink-muted mt-0.5 flex flex-wrap gap-x-2">
              <span>{data.product.category}</span>
              <span aria-hidden="true">·</span>
              <span>
                {money0(data.product.effectivePrice)}
                {data.product.discount > 0 && <> ({data.product.discount}% off {money0(data.product.price)})</>}
              </span>
              {data.product.bestseller && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber font-semibold">★ Bestseller</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-1.5">
          <div className="segmented" role="group" aria-label="Report period" data-print-hide>
            {MARKETING_RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={range === r.value}
                title={r.long}
                className={`segmented-item px-3 py-1.5 text-xs ${range === r.value ? 'segmented-item-active' : ''}`}
                onClick={() => changeRange(r.value)}
                onMouseEnter={() => prefetch(r.value)}
                onFocus={() => prefetch(r.value)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-ink-muted">
            {rangeInfo.long}: {fmtDate(data.period.start)} – {fmtDate(data.period.end)}
            {prev ? ', compared with the period before' : ''} · Updated{' '}
            {new Date(data.generatedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
          </p>
        </div>
      </div>

      {error && (
        <div className="form-alert text-xs" role="alert">
          Showing the last loaded report. {error}
        </div>
      )}

      {/* Everything below stays on screen (dimmed) while a new range loads: no layout jump */}
      <div className={`space-y-5 transition-opacity duration-200 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
        {/* KPI row */}
        <section className="grid grid-cols-2 lg:grid-cols-6 gap-3" aria-label="Key figures">
          <div className="col-span-2 stat-tile border border-border p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-3">
              <span className="stat-label text-xs">Revenue</span>
              <Delta current={cur.revenue} previous={prev?.revenue} />
            </div>
            <div className="flex items-end justify-between gap-3">
              <p className="font-heading font-semibold text-ink text-[2.75rem] sm:text-5xl leading-none [overflow-wrap:anywhere]">
                {currency}
                {compactNumber(cur.revenue)}
              </p>
              <Sparkline values={spark('revenue')} label="Revenue trend" />
            </div>
            <p className="text-[11px] text-ink-muted">
              Paid sales of this product{prev ? ` · was ${money0(prev.revenue)}` : ''}
            </p>
          </div>
          <Stat label="Units sold" value={cur.unitsSold.toLocaleString('en-IN')} current={cur.unitsSold} previous={prev?.unitsSold} spark={spark('units')} />
          <Stat label="Paid orders" value={cur.paidOrders.toLocaleString('en-IN')} current={cur.paidOrders} previous={prev?.paidOrders} spark={spark('orders')} />
          <Stat
            label="Checkout conversion"
            value={`${conversion}%`}
            current={conversion}
            previous={prevConversion}
            note={`${cur.paidOrders} of ${cur.checkouts} checkouts paid`}
          />
          <Stat
            label="Avg. basket"
            value={money0(cur.avgBasketValue)}
            current={cur.avgBasketValue}
            previous={prev?.avgBasketValue}
            note={`${cur.avgUnitsPerOrder} of these per order`}
          />
        </section>

        {/* Trend */}
        <section>
          <Card
            title="Sales trend"
            subtitle={`By ${data.period.bucket}, paid orders only`}
            action={
              <div className="segmented" role="group" aria-label="Trend measure" data-print-hide>
                {(['revenue', 'units', 'orders'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={metric === m}
                    className={`segmented-item px-3 py-1 text-xs capitalize ${metric === m ? 'segmented-item-active' : ''}`}
                    onClick={() => setMetric(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
            }
          >
            <TrendChart
              points={points}
              name={metric[0].toUpperCase() + metric.slice(1)}
              format={trendFormat[metric]}
              axisFormat={(v) => (metric === 'revenue' ? `${currency}${compactNumber(v)}` : compactNumber(v))}
            />
          </Card>

        </section>

        {/* Funnel + checkout health */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="lg:col-span-2" title="Demand to delivery funnel" subtitle="Live demand (now), then what happened to this period's checkouts">
            <FunnelChart
              steps={[
                { key: 'wish', label: 'Wishlisted', value: data.funnel.wishlisted, note: 'shoppers, now', group: 'live' },
                { key: 'cart', label: 'In carts', value: data.funnel.inCarts, note: `shoppers now · ${data.funnel.cartUnits} units`, group: 'live', showRate: false },
                { key: 'checkout', label: 'Checkouts', value: data.funnel.checkouts, note: 'in the period', group: 'period' },
                { key: 'paid', label: 'Paid', value: data.funnel.paid, group: 'period' },
                { key: 'delivered', label: 'Delivered', value: data.funnel.delivered, group: 'period' },
              ]}
            />
          </Card>
          <Card title="Checkout health" subtitle="Where orders leak">
            <dl className="grid grid-cols-2 gap-3">
              <Figure label="Abandoned" value={cur.abandoned} share={rate(cur.abandoned, cur.checkouts)} of="checkouts" bad />
              <Figure label="Awaiting payment" value={cur.awaitingPayment} share={rate(cur.awaitingPayment, cur.checkouts)} of="checkouts" />
              <Figure label="Cancelled after paying" value={cur.cancelledAfterPayment} share={rate(cur.cancelledAfterPayment, cur.paidOrders)} of="paid" bad />
              <Figure label="Refunded" value={cur.refunded} share={rate(cur.refunded, cur.paidOrders)} of="paid" bad />
            </dl>
          </Card>
        </section>

        {/* Customers, reviews, category */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card title="Customers" subtitle="Buyers of this product in the period">
            <div className="space-y-4">
              <SegmentedBar
                parts={[
                  { key: 'new', label: 'New to the store', value: data.customers.newToStore, color: 'var(--color-chart-1)' },
                  { key: 'ret', label: 'Returning', value: data.customers.returning, color: 'var(--color-chart-2)' },
                ]}
              />
              <dl className="grid grid-cols-2 gap-3 pt-1">
                <Mini label="Buyers" value={cur.buyers.toLocaleString('en-IN')} sub={<Delta current={cur.buyers} previous={prev?.buyers} />} />
                <Mini
                  label="Repeat buyers"
                  value={`${rate(data.customers.repeatBuyersAllTime, data.customers.buyersAllTime)}%`}
                  sub={`${data.customers.repeatBuyersAllTime} of ${data.customers.buyersAllTime}, all time`}
                />
              </dl>
            </div>
          </Card>

          <Card title="Reviews & sentiment" subtitle={`${data.reviews.allTime.count} reviews in total`}>
            <div className="flex items-end gap-3">
              <p className="font-heading text-4xl font-semibold text-ink leading-none">{data.reviews.allTime.average || '—'}</p>
              <p className="text-amber text-base pb-0.5" aria-label={`${data.reviews.allTime.average} out of 5`}>
                {[1, 2, 3, 4, 5].map((s) => (s <= Math.round(data.reviews.allTime.average) ? '★' : '☆')).join('')}
              </p>
            </div>
            <dl className="grid grid-cols-3 gap-3 mt-4">
              <Mini label="New reviews" value={String(data.reviews.current.count)} sub={<Delta current={data.reviews.current.count} previous={data.reviews.previous?.count} />} />
              <Mini label="4–5 ★" value={`${rate(data.reviews.current.positive, data.reviews.current.count)}%`} sub="this period" />
              <Mini label="1–2 ★" value={`${rate(data.reviews.current.negative, data.reviews.current.count)}%`} sub="this period" />
            </dl>
          </Card>

          <Card title="Position in category" subtitle={data.category.name}>
            <div className="flex items-end gap-2">
              <p className="font-heading text-4xl font-semibold text-ink leading-none">{data.category.rank ? `#${data.category.rank}` : '—'}</p>
              <p className="text-xs text-ink-muted pb-1">
                {data.category.rank ? `of ${data.category.sellers} products that sold` : 'no sales in this period'}
              </p>
            </div>
            <div className="mt-4 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-ink-secondary">Share of category revenue</span>
                <span className="font-semibold text-ink tabular-nums">{data.category.share}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-canvas-muted overflow-hidden">
                <div className="h-full rounded-full bg-[var(--color-chart-1)]" style={{ width: `${Math.min(100, data.category.share)}%` }} />
              </div>
              <p className="text-[11px] text-ink-muted">
                {money0(data.category.productRevenue)} of {money0(data.category.categoryRevenue)} · {data.category.products} products listed
              </p>
            </div>
          </Card>
        </section>

        {/* Regions + bought together */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card
            title="Where it sells"
            subtitle="Paid revenue by shipping address"
            action={
              <div className="segmented" role="group" aria-label="Region level" data-print-hide>
                {(['states', 'cities'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={region === r}
                    className={`segmented-item px-3 py-1 text-xs capitalize ${region === r ? 'segmented-item-active' : ''}`}
                    onClick={() => setRegion(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            }
          >
            <BarList
              rows={regionRows.map((r) => ({
                key: r.name,
                label: r.name,
                value: r.revenue,
                display: `${money0(r.revenue)} · ${rate(r.revenue, totalRegionRevenue)}%`,
                hint: `${r.orders} orders · ${r.units} units`,
              }))}
            />
          </Card>

          <Card title="Frequently bought together" subtitle="Other products in the same paid orders">
            {data.crossSell.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-faint">Bought on its own in this period.</p>
            ) : (
              <ul className="divide-y divide-border">
                {data.crossSell.map((c) => (
                  <li key={c.productId} className="flex items-center gap-3 py-2.5">
                    {c.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.image} alt="" loading="lazy" className="w-9 h-9 rounded-lg object-cover border border-border shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-canvas-muted border border-border shrink-0" aria-hidden="true" />
                    )}
                    <Link href={`/product-dashboard/${c.productId}/marketing?range=${range}`} className="min-w-0 flex-1 text-sm font-medium text-ink hover:text-primary truncate">
                      {c.name}
                    </Link>
                    <span className="text-xs text-ink-muted whitespace-nowrap tabular-nums">
                      <span className="font-semibold text-ink">{rate(c.orders, cur.paidOrders)}%</span> of orders
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        {/* Timing */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card title="Best days to promote" subtitle={`Paid orders by weekday (${data.timeZone.replace('_', ' ')})`}>
            <ColumnChart
              values={data.timing.weekday.map((d) => d.orders)}
              labels={WEEKDAYS}
              longLabels={WEEKDAYS_LONG}
              format={(v) => `${v} order${v === 1 ? '' : 's'}`}
            />
          </Card>
          <Card title="Best hours to promote" subtitle="Paid orders by hour of the day">
            <ColumnChart
              values={data.timing.hour.map((h) => h.orders)}
              labels={data.timing.hour.map((_, h) => hourLabel(h).replace(' ', ''))}
              longLabels={data.timing.hour.map((_, h) => `${hourLabel(h)} – ${hourLabel((h + 1) % 24)}`)}
              format={(v) => `${v} order${v === 1 ? '' : 's'}`}
              showLabel={(h) => h % 6 === 0}
            />
          </Card>
        </section>

        {/* Pricing & promotions + stock */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card title="Price points" subtitle="Units sold at each price paid">
            <BarList
              rows={data.pricePoints.map((p) => ({
                key: String(p.price),
                label: money(p.price, currency),
                value: p.units,
                display: `${p.units} units`,
                hint: `${p.orders} orders · ${money0(p.revenue)}`,
              }))}
            />
          </Card>

          <Card title="Coupons & discounts" subtitle={`${rate(cur.couponOrders, cur.paidOrders)}% of paid orders used a coupon`}>
            <dl className="grid grid-cols-2 gap-3 mb-3">
              <Mini label="Discount given" value={money0(cur.discountGiven)} sub={<Delta current={cur.discountGiven} previous={prev?.discountGiven} upIsGood={false} />} />
              <Mini label="Coupon orders" value={String(cur.couponOrders)} sub={`of ${cur.paidOrders} paid`} />
            </dl>
            {data.coupons.length === 0 ? (
              <p className="text-xs text-ink-faint">No coupons used in this period.</p>
            ) : (
              <table className="w-full text-xs">
                <thead className="text-ink-muted">
                  <tr>
                    <th className="text-left font-semibold py-1">Code</th>
                    <th className="text-right font-semibold py-1">Orders</th>
                    <th className="text-right font-semibold py-1">Discount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.coupons.map((c) => (
                    <tr key={c.code} className="border-t border-border">
                      <td className="py-1.5 font-mono text-ink">{c.code}</td>
                      <td className="py-1.5 text-right tabular-nums text-ink">{c.orders}</td>
                      <td className="py-1.5 text-right tabular-nums text-ink-secondary">{money0(c.discount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="Stock vs demand" subtitle="Can it support a campaign?">
            <StockPanel report={data} />
          </Card>
        </section>

        <p className="text-[11px] text-ink-faint leading-relaxed">
          Revenue counts paid orders (and delivered cash-on-delivery orders), excluding full refunds, at the price paid for this
          product&apos;s lines. Discounts are shared out over an order&apos;s lines by value. Page views, traffic sources and ad
          spend aren&apos;t tracked by the store yet, so the funnel starts at wishlists.
        </p>
      </div>
    </div>
  );
}

// ---- Pieces ----

function Card({ title, subtitle, action, children, className = '' }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`card p-4 sm:p-5 min-w-0 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="font-heading text-base font-semibold text-ink">{title}</h2>
          {subtitle && <p className="text-[11px] text-ink-muted mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

/** Signed change against the previous period; green when the move is good, red when it is bad. */
function Delta({ current, previous, upIsGood = true }: { current: number; previous: number | null | undefined; upIsGood?: boolean }) {
  const change = pctChange(current, previous);
  if (change === null) return previous === 0 && current > 0 ? <span className="text-[11px] font-semibold text-ink-muted">New</span> : null;
  if (change === 0) return <span className="text-[11px] font-semibold text-ink-muted">No change</span>;
  const good = change > 0 === upIsGood;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold whitespace-nowrap ${
        good ? 'text-status-success dark:text-status-success-soft' : 'text-status-danger dark:text-status-danger-soft'
      }`}
      title="Compared with the previous period"
    >
      <span aria-hidden="true">{change > 0 ? '▲' : '▼'}</span>
      {Math.abs(change)}%<span className="sr-only"> {change > 0 ? 'up' : 'down'} on the previous period</span>
    </span>
  );
}

function Stat({
  label,
  value,
  current,
  previous,
  note,
  spark,
}: {
  label: string;
  value: string;
  current: number;
  previous: number | null | undefined;
  note?: string;
  spark?: number[];
}) {
  return (
    <div className="stat-tile border border-border p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <span className="stat-label text-xs">{label}</span>
        <Delta current={current} previous={previous} />
      </div>
      <p className="stat-value text-2xl [overflow-wrap:anywhere]">{value}</p>
      {spark ? <Sparkline values={spark} label={`${label} trend`} /> : <p className="text-[11px] text-ink-muted">{note}</p>}
    </div>
  );
}

function Mini({ label, value, sub }: { label: string; value: string; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-ink-muted">{label}</dt>
      <dd className="font-heading text-lg font-semibold text-ink leading-tight [overflow-wrap:anywhere]">{value}</dd>
      {sub && <dd className="text-[11px] text-ink-muted">{sub}</dd>}
    </div>
  );
}

function Figure({ label, value, share, of, bad = false }: { label: string; value: number; share: number; of: string; bad?: boolean }) {
  const alarming = bad && share >= 15;
  return (
    <div className="rounded-lg border border-border bg-canvas p-3 min-w-0">
      <dt className="text-[11px] text-ink-muted leading-tight">{label}</dt>
      <dd className="font-heading text-xl font-semibold text-ink mt-1">{value}</dd>
      <dd className={`text-[11px] ${alarming ? 'text-status-danger dark:text-status-danger-soft font-semibold' : 'text-ink-muted'}`}>
        {alarming && <span aria-hidden="true">⚠ </span>}
        {share}% of {of}
      </dd>
    </div>
  );
}

function StockPanel({ report }: { report: MarketingReport }) {
  const { stock, dailyVelocity, daysOfCover } = report.inventory;
  const tone = stock === 0 || (daysOfCover !== null && daysOfCover < 14) ? 'danger' : daysOfCover !== null && daysOfCover < 30 ? 'warning' : 'good';
  const label =
    stock === 0 ? 'Out of stock' : daysOfCover === null ? 'No sales to measure against' : `About ${daysOfCover} days of stock`;
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3">
        <Mini label="In stock" value={stock.toLocaleString('en-IN')} sub="units now" />
        <Mini label="Selling" value={`${dailyVelocity}/day`} sub="in this period" />
      </dl>
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <span className="font-semibold text-ink">
            {tone !== 'good' && <span aria-hidden="true">⚠ </span>}
            {label}
          </span>
          <span className="text-ink-muted">60-day scale</span>
        </div>
        <Meter value={stock === 0 ? 0 : daysOfCover ?? 60} max={60} tone={tone} />
      </div>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="pb-16 max-w-7xl mx-auto space-y-5" aria-busy="true" aria-label="Loading the marketing report">
      <Skeleton height={36} width={180} />
      <Skeleton height={96} className="rounded-xl" />
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <Skeleton height={140} className="col-span-2 rounded-[20px]" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={140} className="rounded-[20px]" />
        ))}
      </div>
      <Skeleton height={320} className="rounded-xl" />
    </div>
  );
}

