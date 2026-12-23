/**
 * Pure helpers for the product marketing report page: period comparisons, rates and labels.
 */
import type { MarketingBucket, MarketingRange } from '../types/marketing';

export const MARKETING_RANGES: { value: MarketingRange; label: string; long: string }[] = [
  { value: '7d', label: '7D', long: 'Last 7 days' },
  { value: '30d', label: '30D', long: 'Last 30 days' },
  { value: '90d', label: '90D', long: 'Last 90 days' },
  { value: '12m', label: '12M', long: 'Last 12 months' },
  { value: 'all', label: 'All', long: 'All time' },
];

export const parseRange = (value: unknown): MarketingRange =>
  MARKETING_RANGES.some((r) => r.value === value) ? (value as MarketingRange) : '30d';

/** Percent change from `previous` to `current`; null when there is nothing to compare against. */
export function pctChange(current: number, previous: number | null | undefined): number | null {
  if (previous === null || previous === undefined) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

/** `part` as a percent of `whole`, one decimal; 0 when `whole` is 0. */
export const rate = (part: number, whole: number): number =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;

/** 1,284 · 12.9K · 4.2L · 1.3Cr (Indian grouping for money-sized numbers). */
export function compactNumber(n: number): string {
  const abs = Math.abs(n);
  const fmt = (v: number) => (Math.round(v * 10) / 10).toLocaleString('en-IN');
  if (abs >= 1e7) return `${fmt(n / 1e7)}Cr`;
  if (abs >= 1e5) return `${fmt(n / 1e5)}L`;
  if (abs >= 1e4) return `${fmt(n / 1e3)}K`;
  return Math.round(n).toLocaleString('en-IN');
}

export const money = (n: number, currency = '₹') =>
  `${currency}${Math.round(n).toLocaleString('en-IN')}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Axis/tooltip label of a series bucket key: "14 Dec", "w/c 14 Dec", "Dec 2026". */
export function bucketLabel(key: string, bucket: MarketingBucket, long = false): string {
  const [y, m, d] = key.split('-').map(Number);
  if (bucket === 'month') return long ? `${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]}${m === 1 ? ` ’${String(y).slice(2)}` : ''}`;
  const day = `${d} ${MONTHS[m - 1]}`;
  return bucket === 'week' && long ? `Week of ${day}` : day;
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** "8 pm", "12 am" */
export const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'am' : 'pm'}`;

/** Index of the largest value (first one on ties); -1 when every value is 0. */
export function peakIndex(values: number[]): number {
  let best = -1;
  values.forEach((v, i) => {
    if (v > 0 && (best === -1 || v > values[best])) best = i;
  });
  return best;
}
