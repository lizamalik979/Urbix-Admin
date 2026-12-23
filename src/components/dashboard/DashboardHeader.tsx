'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  RefreshCw, 
  Plus, 
  Download, 
  Calendar, 
  ChevronDown, 
  Check, 
  Clock, 
  Upload,
} from 'lucide-react';
import { Button, Badge } from '../ui';
import type { CustomDateRange, DateRangeOption } from '../../types/dashboard';

interface DateOption {
  id: DateRangeOption;
  label: string;
}

const DATE_OPTIONS: DateOption[] = [
  { id: 'today', label: 'Today' },
  { id: '7days', label: 'Last 7 days' },
  { id: '30days', label: 'Last 30 days' },
  { id: 'quarter', label: 'This Quarter (90d)' },
  { id: 'custom', label: 'Custom Range' },
];

export interface DashboardHeaderProps {
  dateRange: DateRangeOption;
  setDateRange: (range: DateRangeOption) => void;
  customDates: CustomDateRange;
  setCustomDates: (dates: CustomDateRange) => void;
  compareWithPrevious: boolean;
  setCompareWithPrevious: (compare: boolean) => void;
  lastSyncTime: Date | null;
  onRefresh: () => void;
  isRefreshing: boolean;
  onExport: () => void;
  /** Opens the CSV bulk upload of products. */
  onImport: () => void;
}

export default function DashboardHeader({
  dateRange,
  setDateRange,
  customDates,
  setCustomDates,
  compareWithPrevious,
  setCompareWithPrevious,
  lastSyncTime,
  onRefresh,
  isRefreshing,
  onExport,
  onImport,
}: DashboardHeaderProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [tempStart, setTempStart] = useState(customDates.start || '');
  const [tempEnd, setTempEnd] = useState(customDates.end || '');

  const activeLabel = DATE_OPTIONS.find((opt) => opt.id === dateRange)?.label || 'Select Date';

  const handleSelectOption = (id: DateRangeOption) => {
    if (id === 'custom') {
      setShowCustomModal(true);
    } else {
      setDateRange(id);
    }
    setDropdownOpen(false);
  };

  const applyCustomDates = () => {
    if (tempStart && tempEnd) {
      setCustomDates({ start: tempStart, end: tempEnd });
      setDateRange('custom');
      setShowCustomModal(false);
    }
  };

  const formatLastSync = (time: Date | null): string => {
    if (!time) return 'Never';
    const d = new Date(time);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  return (
    <div className="card p-5 sm:p-6 transition-all">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        {/* Left: Title & Live Sync Indicator */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-h1">
              Sales &amp; Mission Overview
            </h1>
            <Badge variant="accent" size="sm">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
              Live Sync
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-[13px] font-body text-ink-muted">
            <Clock className="w-3.5 h-3.5 text-ink-faint shrink-0" />
            <span className="whitespace-nowrap">
              Last sync: <strong className="font-semibold text-ink">{formatLastSync(lastSyncTime)}</strong>
            </span>
            <span className="text-ink-faint hidden sm:inline">&bull;</span>
            <span className="basis-full sm:basis-auto">Real-time boutique metrics &amp; fulfillment stream</span>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Refresh Button */}
          <Button
            variant="secondary"
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            icon={
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-primary' : 'text-ink-muted'}`} />
            }
          >
            {isRefreshing ? 'Syncing...' : 'Refresh'}
          </Button>

          {/* Export Report Button */}
          <Button
            variant="secondary"
            size="sm"
            onClick={onExport}
            icon={<Download className="w-3.5 h-3.5 text-ink-muted" />}
          >
            Export CSV
          </Button>

          {/* Bulk upload products from a CSV */}
          <Button
            variant="secondary"
            size="sm"
            onClick={onImport}
            icon={<Upload className="w-3.5 h-3.5 text-ink-muted" />}
          >
            Bulk upload
          </Button>

          {/* Add Product Link */}
          <Link href="/add">
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Product
            </Button>
          </Link>
        </div>
      </div>

      {/* Secondary Bar: Filters and Comparative Period Toggle */}
      <div className="mt-5 pt-5 border-t border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Date Filter Dropdown */}
        <div className="relative max-w-full">
          <div className="flex items-center gap-2">
            <span className="nav-label text-ink-muted shrink-0">Range:</span>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="form-input form-input-sm w-auto inline-flex items-center justify-between gap-2 font-medium min-w-[180px] max-w-full cursor-pointer"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Calendar className="w-4 h-4 text-primary shrink-0" />
                <span className="truncate">
                  {dateRange === 'custom' && customDates.start
                    ? `${customDates.start} → ${customDates.end}`
                    : activeLabel}
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" />
            </button>
          </div>

          {dropdownOpen && (
            <div className="absolute left-0 mt-2 w-56 bg-surface border border-border rounded-lg shadow-luxury-lg p-1.5 z-40 animate-fadeIn">
              {DATE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => handleSelectOption(opt.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2 text-[13px] font-body text-left rounded-full cursor-pointer transition ${
                    dateRange === opt.id
                      ? 'bg-admin-sidebar-active text-admin-sidebar-active-text font-semibold'
                      : 'text-ink-secondary hover:bg-canvas hover:text-ink'
                  }`}
                >
                  <span>{opt.label}</span>
                  {dateRange === opt.id && <Check className="w-3.5 h-3.5 text-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Previous Period Toggle */}
        <div className="flex items-center gap-3">
          <label className="relative flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={compareWithPrevious}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCompareWithPrevious(e.target.checked)}
              className="sr-only peer"
            />
            <div className="relative w-9 h-5 bg-border-subtle peer-focus-visible:ring-3 peer-focus-visible:ring-ring/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-transparent after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-secondary after:border-border-subtle after:border after:rounded-full after:h-4 after:w-4 after:shadow-toggle after:transition-all peer-checked:bg-primary"></div>
            <span className="text-[13px] font-medium font-body text-ink-secondary">
              Compare with previous period
            </span>
          </label>
        </div>
      </div>

      {/* Custom Date Range Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-espresso/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card shadow-luxury-xl p-5 sm:p-6 max-w-sm w-full max-h-[calc(100dvh-2rem)] overflow-y-auto space-y-4 animate-in">
            <h3 className="text-h3">Custom Date Filter</h3>
            <p className="text-body-sm">
              Select custom start and end dates to filter your analytics.
            </p>
            <div className="space-y-4">
              <div>
                <label className="form-label block mb-1.5">Start Date</label>
                <input
                  type="date"
                  value={tempStart}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTempStart(e.target.value)}
                  className="form-input"
                />
              </div>
              <div>
                <label className="form-label block mb-1.5">End Date</label>
                <input
                  type="date"
                  value={tempEnd}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTempEnd(e.target.value)}
                  className="form-input"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowCustomModal(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={applyCustomDates}
                disabled={!tempStart || !tempEnd}
              >
                Apply Range
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
