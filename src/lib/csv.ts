/** Minimal CSV export for the admin tables. */

type Cell = string | number | boolean | null | undefined;

const escapeCell = (value: Cell): string => {
  if (value === null || value === undefined) return '';
  const text = String(value);
  // Neutralise spreadsheet formulas in user-supplied text (names, notes, addresses)
  const safe = /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const toCsv = (header: string[], rows: Cell[][]): string =>
  [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n');

export const downloadCsv = (filename: string, csv: string): void => {
  saveBlob(filename, new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
};

/** Save a Blob (e.g. a file the API sent) through the browser's download. */
export const saveBlob = (filename: string, blob: Blob): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
