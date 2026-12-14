'use client';

import React, { useState, type Key, type ReactNode } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { Skeleton } from './Skeleton';
import { EmptyState } from './EmptyState';

export interface DataTableColumn<T> {
  key: string;
  label: ReactNode;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  className?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- cell values are heterogeneous; callers type their own render params
  render?: (value: any, row: T, index: number) => ReactNode;
}

export interface DataTablePagination {
  page: number;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
}

export interface DataTableProps<T> {
  columns?: DataTableColumn<T>[];
  data?: T[];
  keyField?: string;
  isLoading?: boolean;
  emptyMessage?: ReactNode;
  emptyDescription?: ReactNode;
  selectable?: boolean;
  selectedKeys?: Key[];
  onSelectRow?: (key: Key, checked: boolean) => void;
  onSelectAll?: (checked: boolean) => void;
  sortColumn?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  pagination?: DataTablePagination | null;
  headerActions?: ReactNode;
  className?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cell values are heterogeneous; callers type their own render params
export const DataTable = <T extends Record<string, any>>({
  columns = [],
  data = [],
  keyField = 'id',
  isLoading = false,
  emptyMessage = 'No records found',
  emptyDescription = 'Try adjusting your filters or search criteria.',
  selectable = false,
  selectedKeys = [],
  onSelectRow,
  onSelectAll,
  sortColumn,
  sortDirection,
  onSort,
  pagination = null,
  headerActions = null,
  className = '',
}: DataTableProps<T>) => {
  const [density, setDensity] = useState<'compact' | 'default'>('default');

  const isAllSelected = data.length > 0 && selectedKeys.length === data.length;
  const isPartiallySelected = selectedKeys.length > 0 && selectedKeys.length < data.length;

  const paddingClass = density === 'compact' ? 'py-2 px-3 text-xs' : 'py-3.5 px-4 text-sm';
  const headerPaddingClass = density === 'compact' ? 'py-2.5 px-3 text-xs' : 'py-3 px-4 text-xs';

  return (
    <div className={`w-full bg-surface border border-border rounded-xl overflow-hidden flex flex-col ${className}`}>
      {/* Table Toolbar */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-4 bg-canvas">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          {selectable && selectedKeys.length > 0 && (
            <span className="font-medium text-ink bg-sand text-primary dark:bg-primary/20 dark:text-primary-300 px-3 py-1 rounded-full">
              {selectedKeys.length} selected
            </span>
          )}
          {pagination ? (
            <span>Showing {data.length} of {pagination.totalItems ?? data.length} records</span>
          ) : (
            <span>{data.length} records</span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {headerActions}
          {/* Density toggle button */}
          <button
            type="button"
            onClick={() => setDensity(density === 'compact' ? 'default' : 'compact')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
              density === 'compact'
                ? 'bg-tertiary text-tertiary-foreground border-tertiary dark:bg-neutral-50 dark:text-neutral-950'
                : 'bg-surface text-ink-muted border-border hover:border-primary'
            }`}
            title="Toggle compact/spacious view density"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{density === 'compact' ? 'Compact' : 'Default'}</span>
          </button>
        </div>
      </div>

      {/* Table Container with Sticky Header */}
      <div className="overflow-x-auto relative min-h-[160px]">
        <table className="table-base table-stack border-collapse">
          <thead className="table-head sticky top-0 z-10">
            <tr>
              {selectable && (
                <th className={`w-10 ${headerPaddingClass}`}>
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = isPartiallySelected;
                    }}
                    onChange={(e) => onSelectAll?.(e.target.checked)}
                    className="w-4 h-4 rounded border-border text-primary focus:ring-primary/30 cursor-pointer"
                  />
                </th>
              )}
              {columns.map((col) => {
                const isSorted = sortColumn === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`${headerPaddingClass} ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'} ${col.className || ''}`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => onSort?.(col.key)}
                        className="inline-flex items-center gap-1 font-medium hover:text-ink transition-colors cursor-pointer"
                      >
                        <span>{col.label}</span>
                        {isSorted ? (
                          sortDirection === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-primary" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-primary" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                        )}
                      </button>
                    ) : (
                      <span>{col.label}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {selectable && (
                    <td className={paddingClass}>
                      <Skeleton className="w-4 h-4 rounded" />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td key={col.key} className={paddingClass}>
                      <Skeleton className="h-4 w-3/4 rounded" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="py-12 text-center"
                >
                  <EmptyState
                    title={emptyMessage}
                    description={emptyDescription}
                  />
                </td>
              </tr>
            ) : (
              data.map((row, index) => {
                const key: Key = row[keyField] ?? index;
                const isSelected = selectedKeys.includes(key);

                return (
                  <tr
                    key={key}
                    className={`transition-colors hover:bg-primary-50/60 dark:hover:bg-canvas-muted ${
                      isSelected ? 'bg-primary-50/60 dark:bg-status-warning-deep/40' : ''
                    }`}
                  >
                    {selectable && (
                      <td className={paddingClass}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => onSelectRow?.(key, e.target.checked)}
                          className="w-4 h-4 rounded border-border text-primary focus:ring-primary/30 cursor-pointer"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        data-label={typeof col.label === 'string' ? col.label : undefined}
                        className={`${paddingClass} ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'} text-ink`}
                      >
                        {col.render ? col.render(row[col.key], row, index) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {pagination && (
        <div className="px-4 py-3 border-t border-border bg-canvas flex items-center justify-between text-xs text-ink-muted">
          <div>
            Page <span className="font-medium text-ink">{pagination.page}</span> of{' '}
            <span className="font-medium text-ink">{pagination.totalPages || 1}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange?.(pagination.page - 1)}
              className="p-1.5 rounded-full border border-border hover:border-primary hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={pagination.page >= (pagination.totalPages || 1)}
              onClick={() => pagination.onPageChange?.(pagination.page + 1)}
              className="p-1.5 rounded-full border border-border hover:border-primary hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataTable;
