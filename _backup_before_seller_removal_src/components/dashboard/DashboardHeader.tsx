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
    <div className="bg-white dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-850 p-5 shadow-[0_1px_3px_rgba(20,10,6,0.04)] transition-all">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        {/* Left: Title & Live Sync Indicator */}
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl sm:text-3xl font-normal tracking-tight text-neutral-950 dark:text-neutral-50">
              Sales &amp; Mission Overview
            </h1>
            <Badge variant="accent" size="sm">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
              Live Sync
            </Badge>
          </div>
          <div className="flex items-center gap-2 mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
            <span>
              Last sync: <strong className="font-medium text-neutral-950 dark:text-neutral-50">{formatLastSync(lastSyncTime)}</strong>
            </span>
            <span className="text-neutral-300 dark:text-neutral-700">&bull;</span>
            <span>Real-time boutique metrics &amp; fulfillment stream</span>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Refresh Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            icon={
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-neutral-950 dark:text-white' : 'text-neutral-500 dark:text-neutral-400'}`} />
            }
          >
            {isRefreshing ? 'Syncing...' : 'Refresh'}
          </Button>

          {/* Export Report Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={onExport}
            icon={<Download className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />}
          >
            Export CSV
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
      <div className="mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-850 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Date Filter Dropdown */}
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider font-medium text-neutral-500 dark:text-neutral-400">Range:</span>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="inline-flex items-center justify-between gap-2 px-3 py-1.5 text-xs font-medium text-neutral-950 dark:text-neutral-50 bg-neutral-50 dark:bg-neutral-975 hover:bg-neutral-100 dark:hover:bg-neutral-900 border border-neutral-200 dark:border-neutral-850 rounded-md transition shadow-2xs min-w-[160px] cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                <span>
                  {dateRange === 'custom' && customDates.start
                    ? `${customDates.start} → ${customDates.end}`
                    : activeLabel}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
            </button>
          </div>

          {dropdownOpen && (
            <div className="absolute left-0 mt-2 w-52 bg-white dark:bg-neutral-950 rounded-lg shadow-xl border border-neutral-200 dark:border-neutral-850 py-1.5 z-40 animate-fadeIn">
              {DATE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => handleSelectOption(opt.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left cursor-pointer transition ${
                    dateRange === opt.id
                      ? 'bg-primary-50 dark:bg-status-warning-deep text-neutral-950 dark:text-neutral-50 font-semibold'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900'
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
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={compareWithPrevious}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCompareWithPrevious(e.target.checked)}
              className="sr-only peer"
            />
            <div className="relative w-9 h-5 bg-neutral-200 dark:bg-neutral-850 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
            <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Compare with previous period
            </span>
          </label>
        </div>
      </div>

      {/* Custom Date Range Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-neutral-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-950 rounded-xl shadow-2xl border border-neutral-200 dark:border-neutral-850 p-6 max-w-sm w-full space-y-4">
            <h3 className="font-serif text-lg font-medium text-neutral-950 dark:text-neutral-50">Custom Date Filter</h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Select custom start and end dates to filter your analytics.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1">Start Date</label>
                <input
                  type="date"
                  value={tempStart}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTempStart(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-neutral-200 rounded-md focus:border-primary outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1">End Date</label>
                <input
                  type="date"
                  value={tempEnd}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTempEnd(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-neutral-200 rounded-md focus:border-primary outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200">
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
