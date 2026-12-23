/** Calls to the product CSV endpoints (admin). The pure helpers and types are in ./productCsv. */

import axios, { isAxiosError } from 'axios';
import { saveBlob } from './csv';
import {
  filenameFromDisposition,
  readErrorBody,
  rowErrorsOf,
  type ImportReport,
  type ImportResponse,
  type ImportRowError,
} from './productCsv';

export interface CsvDownload {
  filename: string;
  /** X-Export-Count / X-Export-Skipped of an export (null for the template). */
  count: number | null;
  skipped: number | null;
}

const headerNumber = (value: unknown): number | null => {
  const n = Number(value);
  return value !== undefined && value !== null && value !== '' && Number.isFinite(n) ? n : null;
};

/** Download a CSV from the API (with the admin token) and hand it to the browser. */
export const downloadProductCsv = async (
  backendUrl: string,
  token: string,
  path: 'bulk-export' | 'bulk-template',
  params?: Record<string, string>,
): Promise<CsvDownload> => {
  const res = await axios.get<Blob>(`${backendUrl}/api/v1/product/${path}`, {
    headers: { token },
    params,
    responseType: 'blob',
  });
  const fallback = path === 'bulk-template' ? 'product-import-template.csv' : `products-${new Date().toISOString().slice(0, 10)}.csv`;
  const filename = filenameFromDisposition(res.headers['content-disposition']) ?? fallback;
  saveBlob(filename, res.data);
  return {
    filename,
    count: headerNumber(res.headers['x-export-count']),
    skipped: headerNumber(res.headers['x-export-skipped']),
  };
};

export interface ImportFailure {
  message: string;
  /** Row problems in the file (nothing was imported). Empty for other failures. */
  errors: ImportRowError[];
  status?: number;
}

/** Upload the CSV. With dryRun the server only validates it and reports what it would do. */
export const uploadProductCsv = async (
  backendUrl: string,
  token: string,
  file: File,
  options: { dryRun: boolean; createCategories: boolean },
): Promise<{ report: ImportReport; message: string }> => {
  const form = new FormData();
  form.append('file', file);
  const res = await axios.post<ImportResponse>(`${backendUrl}/api/v1/product/bulk-upload`, form, {
    headers: { token },
    params: { dryRun: String(options.dryRun), createCategories: String(options.createCategories) },
  });
  return { report: res.data.data, message: res.data.message ?? '' };
};

/** Turn a failed request (download or upload) into a message, and the row problems when there are any. */
export const describeCsvFailure = async (err: unknown, fallback: string): Promise<ImportFailure> => {
  if (!isAxiosError(err)) return { message: fallback, errors: [] };
  const status = err.response?.status;
  const body = await readErrorBody(err.response?.data);
  if (!err.response) {
    return { message: 'Could not reach the server. Check your connection and try again.', errors: [] };
  }
  if (status === 409) {
    return {
      status,
      errors: rowErrorsOf(body),
      message: body?.message || 'A product changed while the import was being saved, so nothing was imported. Export again and redo your edits.',
    };
  }
  return { status, errors: rowErrorsOf(body), message: body?.message || err.message || fallback };
};
