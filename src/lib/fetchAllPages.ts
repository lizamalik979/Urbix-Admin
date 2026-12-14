import type { ApiPagination } from '../types';

/** One page as the caller read it from a list endpoint. */
export interface FetchedPage<T> {
  success: boolean;
  message?: string;
  items: T[];
  pagination?: ApiPagination | null;
}

export interface AllPagesResult<T> {
  items: T[];
  /** True when the page cap was reached while the server still had more pages. */
  truncated: boolean;
  /** The server's total for the query, when it sent one. */
  total?: number;
}

/**
 * Reads a paginated list from page 1 until the server reports no next page, or `maxPages` is reached.
 * A page answered with `success: false` throws (with the server's message), so an export never
 * passes off a partial list as the whole one.
 */
export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<FetchedPage<T>>,
  maxPages: number,
): Promise<AllPagesResult<T>> {
  const items: T[] = [];
  let total: number | undefined;
  for (let page = 1; page <= maxPages; page++) {
    const res = await fetchPage(page);
    if (!res.success) throw new Error(res.message || `Page ${page} could not be loaded`);
    items.push(...res.items);
    total = res.pagination?.total ?? total;
    if (!res.pagination?.hasNextPage) return { items, truncated: false, total };
  }
  return { items, truncated: true, total };
}
