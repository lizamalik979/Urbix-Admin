/** Formatting shared by the orders and transactions panels. Amounts are rupees (INR). */

export const formatMoney = (amount: number | null | undefined, currency = '₹', fractionDigits = 2): string =>
  `${currency}${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}`;

const toDate = (value: string | number | Date | null | undefined): Date | null => {
  if (value === null || value === undefined || value === '') return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "11 Dec 2026" */
export const formatDate = (value: string | number | Date | null | undefined, fallback = '—'): string => {
  const d = toDate(value);
  return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : fallback;
};

/** "2:05 pm" */
export const formatTime = (value: string | number | Date | null | undefined, fallback = ''): string => {
  const d = toDate(value);
  return d ? d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : fallback;
};

/** "11 Dec 2026, 2:05 pm" */
export const formatDateTime = (value: string | number | Date | null | undefined, fallback = '—'): string => {
  const d = toDate(value);
  return d ? `${formatDate(d)}, ${formatTime(d)}` : fallback;
};

/** "in 12 min", "3 h ago", … relative to now. */
export const formatRelative = (value: string | number | Date | null | undefined, fallback = ''): string => {
  const d = toDate(value);
  if (!d) return fallback;
  const diffMs = d.getTime() - Date.now();
  const abs = Math.abs(diffMs);
  const minutes = Math.round(abs / 60000);
  let text: string;
  if (minutes < 1) text = 'less than a minute';
  else if (minutes < 60) text = `${minutes} min`;
  else if (minutes < 60 * 24) text = `${Math.round(minutes / 60)} h`;
  else text = `${Math.round(minutes / (60 * 24))} d`;
  return diffMs >= 0 ? `in ${text}` : `${text} ago`;
};

/** "Asha Rao" from a shipping address; empty when there is no name. */
export const fullName = (a?: { firstName?: string; lastName?: string } | null): string =>
  `${a?.firstName || ''} ${a?.lastName || ''}`.trim();
