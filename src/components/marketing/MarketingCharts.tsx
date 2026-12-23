'use client';

/**
 * Small, dependency-free charts for the marketing report (inline SVG and HTML, no chart library), so the
 * page ships almost no extra JavaScript. Colours come from the --color-chart-* tokens in globals.css
 * (validated for colour-blind separation in light and dark mode); text always uses the ink tokens.
 */

import React, { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';

/** Width of an element, kept up to date as it resizes. */
function useElementWidth<T extends HTMLElement>(initial = 640) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth || initial);
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [initial]);
  return [ref, width] as const;
}

/** Clean axis maximum and ticks: 0 and three steps of 1/2/2.5/5 × 10^n. */
function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / count;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? 10 * pow;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 100) / 100);
  if (ticks[ticks.length - 1] < max) ticks.push(Math.round((ticks[ticks.length - 1] + step) * 100) / 100);
  return ticks;
}

// ---------------------------------------------------------------------------------------------------------
// Trend: one series over time, line + 10% wash, crosshair + tooltip, keyboard navigable, table view.

export interface TrendPoint {
  label: string;
  longLabel: string;
  value: number;
}

export function TrendChart({
  points,
  format,
  axisFormat,
  name,
}: {
  points: TrendPoint[];
  format: (v: number) => string;
  axisFormat: (v: number) => string;
  /** What is plotted ("Revenue"): the accessible name and the table header. */
  name: string;
}) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId();

  const height = 240;
  const pad = { top: 16, right: 16, bottom: 28, left: 48 };
  const plotW = Math.max(width - pad.left - pad.right, 60);
  const plotH = height - pad.top - pad.bottom;

  const max = Math.max(...points.map((p) => p.value), 0);
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;

  const xy = useMemo(
    () =>
      points.map((p, i) => ({
        x: pad.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW),
        y: pad.top + plotH - (p.value / top) * plotH,
      })),
    [points, plotW, plotH, top, pad.left, pad.top],
  );

  if (points.length === 0) return null;

  const line = xy.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${xy[xy.length - 1].x.toFixed(1)},${pad.top + plotH} L${xy[0].x.toFixed(1)},${pad.top + plotH} Z`;

  // At most ~7 x labels, always the first and last
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotW / 90))));
  const showX = (i: number) => i === 0 || i === points.length - 1 || (i % every === 0 && points.length - 1 - i >= every);

  const last = points.length - 1;
  const pointer = (clientX: number, rect: DOMRect) => {
    const x = clientX - rect.left - pad.left;
    const i = Math.round((x / plotW) * (points.length - 1));
    setActive(Math.min(points.length - 1, Math.max(0, i)));
  };

  const a = active !== null ? xy[active] : null;
  const tipLeft = a ? Math.min(Math.max(a.x, 70), width - 70) : 0;

  return (
    <div className="space-y-2">
      <div ref={wrapRef} className="relative w-full select-none">
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${name}: ${points.map((p) => `${p.longLabel} ${format(p.value)}`).join(', ')}`}
          tabIndex={0}
          className="block outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg touch-pan-y"
          onPointerMove={(e) => pointer(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerDown={(e) => pointer(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((v) => v ?? last)}
          onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setActive((v) => Math.max(0, (v ?? last) - 1));
            else if (e.key === 'ArrowRight') setActive((v) => Math.min(last, (v ?? last) + 1));
            else if (e.key === 'Home') setActive(0);
            else if (e.key === 'End') setActive(last);
            else return;
            e.preventDefault();
          }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity="0.14" />
              <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {ticks.map((t) => {
            const y = pad.top + plotH - (t / top) * plotH;
            return (
              <g key={t}>
                <line x1={pad.left} x2={pad.left + plotW} y1={y} y2={y} stroke="var(--color-border)" strokeWidth="1" />
                <text x={pad.left - 8} y={y} dy="0.32em" textAnchor="end" className="fill-ink-muted text-[11px] tabular-nums">
                  {axisFormat(t)}
                </text>
              </g>
            );
          })}

          {points.map((p, i) =>
            showX(i) ? (
              <text
                key={p.label + i}
                x={xy[i].x}
                y={height - 8}
                textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}
                className="fill-ink-muted text-[11px]"
              >
                {p.label}
              </text>
            ) : null,
          )}

          <path d={area} fill={`url(#${gradientId})`} />
          <path d={line} fill="none" stroke="var(--color-chart-1)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

          {/* End marker: the latest value is the one the reader wants */}
          <circle cx={xy[last].x} cy={xy[last].y} r="4.5" fill="var(--color-chart-1)" stroke="var(--color-surface)" strokeWidth="2" />

          {a && active !== null && (
            <g pointerEvents="none">
              <line x1={a.x} x2={a.x} y1={pad.top} y2={pad.top + plotH} stroke="var(--color-ink-faint)" strokeWidth="1" />
              <circle cx={a.x} cy={a.y} r="5" fill="var(--color-chart-1)" stroke="var(--color-surface)" strokeWidth="2" />
            </g>
          )}
        </svg>

        {a && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute -translate-x-1/2 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-luxury"
            style={{ left: tipLeft, top: Math.max(0, a.y - 64) }}
          >
            <div className="text-ink-muted">{points[active].longLabel}</div>
            <div className="font-heading text-sm font-semibold text-ink">{format(points[active].value)}</div>
          </div>
        )}
      </div>

      <details className="text-xs" data-print-hide>
        <summary className="cursor-pointer text-ink-muted hover:text-ink w-fit">View as table</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-border">
          <table className="w-full text-left">
            <thead className="bg-canvas text-ink-muted sticky top-0">
              <tr>
                <th className="px-3 py-1.5 font-semibold">Period</th>
                <th className="px-3 py-1.5 font-semibold text-right">{name}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={p.label + i} className="border-t border-border">
                  <td className="px-3 py-1.5 text-ink-secondary">{p.longLabel}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-ink">{format(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Sparkline for stat tiles: de-emphasised line, the latest point in the accent.

export function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const w = 96;
  const h = 28;
  const max = Math.max(...values, 0) || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 6) + 3, h - 3 - (v / max) * (h - 6)] as const);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="shrink-0">
      <path d={d} fill="none" stroke="var(--color-chart-muted)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="3" fill="var(--color-chart-1)" />
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Ranked horizontal bars (HTML): name, bar, one value at the tip; the rest in the title/tooltip.

export interface BarRow {
  key: string;
  label: ReactNode;
  value: number;
  display: string;
  /** Extra detail for the tooltip ("7 orders · 10 units"). */
  hint?: string;
}

export function BarList({ rows, emptyText = 'No data for this period.' }: { rows: BarRow[]; emptyText?: string }) {
  if (rows.length === 0) return <p className="py-6 text-center text-xs text-ink-faint">{emptyText}</p>;
  const max = Math.max(...rows.map((r) => r.value), 0) || 1;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,9rem)_1fr] sm:grid-cols-[minmax(0,11rem)_1fr] items-center gap-3 text-xs" title={r.hint}>
          <span className="truncate text-ink-secondary font-medium">{r.label}</span>
          <span className="flex items-center gap-2 min-w-0">
            <span className="h-2.5 rounded-r-[4px] bg-[var(--color-chart-1)] shrink-0" style={{ width: `${Math.max((r.value / max) * 100, r.value > 0 ? 2 : 0)}%`, maxWidth: 'calc(100% - 4.5rem)' }} />
            <span className="font-heading font-semibold text-ink tabular-nums whitespace-nowrap">{r.display}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Columns (weekday / hour): the peak in the accent, the rest de-emphasised; hover or focus shows the value.

export function ColumnChart({
  values,
  labels,
  longLabels,
  format,
  showLabel,
  height = 96,
}: {
  values: number[];
  labels: string[];
  longLabels: string[];
  format: (v: number) => string;
  /** Which x labels to print (all by default). */
  showLabel?: (i: number) => boolean;
  height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...values, 0) || 1;
  const peak = values.indexOf(Math.max(...values));
  const hasData = values.some((v) => v > 0);

  return (
    <div className="relative">
      <div className="flex items-end gap-[2px]" style={{ height }} onMouseLeave={() => setActive(null)}>
        {values.map((v, i) => (
          <button
            key={i}
            type="button"
            aria-label={`${longLabels[i]}: ${format(v)}`}
            className="group relative flex h-full flex-1 items-end justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
          >
            <span
              className="block w-full max-w-6 rounded-t-[4px]"
              style={{
                height: `${v > 0 ? Math.max((v / max) * 100, 3) : 0}%`,
                background: hasData && i === peak ? 'var(--color-chart-1)' : 'var(--color-chart-muted)',
              }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[2px] text-[10px] text-ink-muted">
        {labels.map((l, i) => (
          <span key={i} className="flex-1 text-center whitespace-nowrap overflow-visible">
            {!showLabel || showLabel(i) ? l : ''}
          </span>
        ))}
      </div>
      {active !== null && (
        <div
          role="status"
          className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs shadow-luxury whitespace-nowrap z-10"
          style={{ left: `${((active + 0.5) / values.length) * 100}%` }}
        >
          <span className="text-ink-muted">{longLabels[active]}: </span>
          <span className="font-semibold text-ink">{format(values[active])}</span>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Funnel: ordered stages as bars from one baseline, with the step-to-step conversion between them.

export interface FunnelStep {
  key: string;
  label: string;
  value: number;
  note?: string;
  /** Steps in different groups (e.g. live counts vs the period) get no conversion rate between them. */
  group?: string;
  /** False when this step isn't a conversion of the one above it (no rate is shown). */
  showRate?: boolean;
}

export function FunnelChart({ steps }: { steps: FunnelStep[] }) {
  const max = Math.max(...steps.map((s) => s.value), 0) || 1;
  return (
    <ol className="space-y-1">
      {steps.map((s, i) => {
        const prev = steps[i - 1];
        const sameGroup = prev && prev.group === s.group;
        const conv = sameGroup && s.showRate !== false && prev.value > 0 ? Math.round((s.value / prev.value) * 1000) / 10 : null;
        return (
          <li key={s.key}>
            {i > 0 &&
              (sameGroup ? (
                <div className="pl-[7.5rem] sm:pl-[9.5rem] py-0.5 text-[11px] text-ink-muted min-h-3">
                  {s.showRate !== false && <>↓ {conv === null ? '—' : `${conv}%`}</>}
                  {conv !== null && <span className="sr-only"> of {prev.label}</span>}
                </div>
              ) : (
                <div className="my-2 border-t border-dashed border-border" aria-hidden="true" />
              ))}
            <div className="grid grid-cols-[7rem_1fr] sm:grid-cols-[9rem_1fr] items-center gap-2 text-xs">
              <span className="text-ink-secondary font-medium leading-tight">
                {s.label}
                {s.note && <span className="block text-[10px] font-normal text-ink-faint">{s.note}</span>}
              </span>
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="h-6 rounded-r-[4px] shrink-0"
                  style={{
                    width: `${Math.max((s.value / max) * 100, s.value > 0 ? 2 : 0)}%`,
                    maxWidth: 'calc(100% - 3.5rem)',
                    background: 'var(--color-chart-1)',
                    opacity: 1 - i * 0.12,
                  }}
                />
                <span className="font-heading font-semibold text-ink tabular-nums">{s.value.toLocaleString('en-IN')}</span>
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Tall segmented bar: one whole split into two or three parts, share printed inside when it fits.

export function SegmentedBar({ parts }: { parts: { key: string; label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (total === 0) return <p className="py-3 text-xs text-ink-faint">No buyers in this period.</p>;
  return (
    <div className="space-y-2">
      <div
        className="flex h-7 w-full gap-[2px]"
        role="img"
        aria-label={parts.map((p) => `${p.label}: ${p.value} (${Math.round((p.value / total) * 100)}%)`).join(', ')}
      >
        {parts.map((p) => {
          const share = Math.round((p.value / total) * 100);
          if (p.value === 0) return null;
          return (
            <div
              key={p.key}
              className="flex items-center rounded-[4px] px-2 text-[11px] font-semibold text-white overflow-hidden"
              style={{ width: `${(p.value / total) * 100}%`, background: p.color }}
              title={`${p.label}: ${p.value} (${share}%)`}
            >
              {share >= 14 ? `${share}%` : ''}
            </div>
          );
        })}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
            {p.label} <span className="font-semibold text-ink tabular-nums">{p.value.toLocaleString('en-IN')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Meter: a value against a scale, fill colour by severity.

export function Meter({ value, max, tone }: { value: number; max: number; tone: 'good' | 'warning' | 'danger' }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const fill =
    tone === 'danger' ? 'var(--color-status-danger)' : tone === 'warning' ? 'var(--color-status-warning-soft)' : 'var(--color-status-success)';
  return (
    <div className="h-2 w-full rounded-full bg-canvas-muted overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: fill }} />
    </div>
  );
}
