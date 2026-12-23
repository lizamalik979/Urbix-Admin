/**
 * Product CSV import / export: the backend's report types and the pure helpers the products page uses.
 * Endpoints (admin): GET /product/bulk-export, GET /product/bulk-template, POST /product/bulk-upload.
 */

import { toCsv } from './csv';

/** The backend's limits for one upload (see productImport.controller / utils/productCsv in the API). */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 2000;

export interface ImportReportItem {
  name: string;
  category: string;
  /** Spreadsheet rows (the header is row 1). */
  rows: number[];
}

export interface ImportRowError {
  rows: number[];
  /** The product's handle or name, when the problem belongs to one. */
  product: string;
  message: string;
  /** Ready-made line, e.g. "Row 7 (basmati-rice): sellingPrice: …". */
  text?: string;
}

export interface ImportReport {
  dryRun: boolean;
  rows: number;
  created: (ImportReportItem & { variants: number; placeholderImages: boolean; id?: string; note?: string })[];
  updated: (ImportReportItem & { id: string; changes: string[] })[];
  unchanged: (ImportReportItem & { id: string })[];
  skipped: (ImportReportItem & { reason: string })[];
  categoriesCreated: string[];
  errors: ImportRowError[];
}

export interface ImportResponse {
  success: boolean;
  message?: string;
  data: ImportReport;
}

/** Error body of a failed request; `errors` is set when the CSV had row problems. */
export interface ImportErrorBody {
  success?: boolean;
  message?: string;
  errors?: unknown[];
}

/** "Row 7", "Rows 2–4" (contiguous) or "Rows 2, 5, 9". */
export const rowsLabel = (rows: number[]): string => {
  if (rows.length === 0) return 'File';
  if (rows.length === 1) return `Row ${rows[0]}`;
  const sorted = [...rows].sort((a, b) => a - b);
  const contiguous = sorted.every((r, i) => i === 0 || r === sorted[i - 1] + 1);
  return contiguous ? `Rows ${sorted[0]}–${sorted[sorted.length - 1]}` : `Rows ${sorted.join(', ')}`;
};

export const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Products the import would write (created or updated). Zero means there is nothing to import. */
export const changeCount = (report: ImportReport): number => report.created.length + report.updated.length;

/** A reason to refuse the file before sending it, or null when it can go to the server. */
export const checkImportFile = (file: Pick<File, 'name' | 'size' | 'type'>): string | null => {
  if (/\.(xlsx|xls|numbers|ods)$/i.test(file.name)) {
    return 'That is a spreadsheet file, not a CSV. In Excel use File → Save As → CSV UTF-8, then upload that file.';
  }
  if (!/\.csv$/i.test(file.name) && !/csv/i.test(file.type)) return 'Choose a .csv file.';
  if (file.size === 0) return 'That file is empty.';
  if (file.size > MAX_IMPORT_BYTES) return 'The file is larger than 2 MB. Split it into several files and upload them one at a time.';
  return null;
};

/** The filename from a Content-Disposition header, or null. */
export const filenameFromDisposition = (header: unknown): string | null => {
  if (typeof header !== 'string') return null;
  const encoded = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim().replace(/^"|"$/g, ''));
    } catch {
      /* fall back to the plain filename */
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : null;
};

const isRowError = (value: unknown): value is ImportRowError =>
  Boolean(value) &&
  typeof value === 'object' &&
  Array.isArray((value as ImportRowError).rows) &&
  typeof (value as ImportRowError).message === 'string';

/** The row problems in an error body (anything else in `errors` is ignored). */
export const rowErrorsOf = (body: ImportErrorBody | undefined): ImportRowError[] =>
  Array.isArray(body?.errors) ? body.errors.filter(isRowError) : [];

/**
 * The JSON error body of a failed request. A download asks for a Blob, so its error body arrives as one
 * too and has to be read first.
 */
export const readErrorBody = async (data: unknown): Promise<ImportErrorBody | undefined> => {
  let value = data;
  if (typeof Blob !== 'undefined' && value instanceof Blob) value = await value.text();
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  return value && typeof value === 'object' ? (value as ImportErrorBody) : undefined;
};

/** The import problems as a CSV to work through next to the spreadsheet. */
export const rowErrorsCsv = (errors: ImportRowError[]): string =>
  toCsv(
    ['Rows', 'Product', 'Problem'],
    errors.map((e) => [e.rows.join(' '), e.product, e.message]),
  );
