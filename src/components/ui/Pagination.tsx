'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ApiPagination } from '../../types';

export interface PaginationProps {
  pagination?: ApiPagination | null;
  onPageChange: (page: number) => void;
  loading?: boolean;
  className?: string;
}

/**
 * Prev / Next pager for server-paginated lists.
 * `pagination` is the API's { total, page, limit, totalPages, hasNextPage }.
 */
export const Pagination = ({ pagination, onPageChange, loading = false, className = '' }: PaginationProps) => {
  if (!pagination || !pagination.totalPages || pagination.totalPages <= 1) return null;
  const { page = 1, totalPages = 1, total = 0, limit = 0 } = pagination;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);

  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1 py-3 text-[13px] text-ink-muted ${className}`}>
      <span className="whitespace-nowrap">
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-2 ml-auto">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="btn btn-outline btn-sm disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>
        <span className="font-semibold text-ink whitespace-nowrap">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="btn btn-outline btn-sm disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
