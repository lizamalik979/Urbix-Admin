'use client';

import React from 'react';
import Link from 'next/link';
import { 
  ShoppingBag, 
  AlertTriangle, 
  MessageSquare, 
  ShieldAlert, 
  ShieldCheck, 
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { Badge } from '../ui';

export interface NeedsAttentionSectionProps {
  pendingOrdersCount?: number;
  lowStockCount?: number;
  pendingReviewsCount?: number;
  twoFactorEnabled?: boolean;
}

export default function NeedsAttentionSection({
  pendingOrdersCount = 0,
  lowStockCount = 0,
  pendingReviewsCount = 0,
  twoFactorEnabled = false,
}: NeedsAttentionSectionProps) {
  const needsAttention = pendingOrdersCount > 0 || lowStockCount > 0 || pendingReviewsCount > 0 || !twoFactorEnabled;

  if (!needsAttention) {
    return (
      <div className="bg-white dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-850 p-4 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-status-success-bg dark:bg-status-success-deep text-status-success dark:text-status-success-soft rounded-lg">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-medium text-neutral-950 dark:text-neutral-50">
              All Mission Control operations clear
            </h3>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              No backlogged orders, healthy stock inventory, all customer reviews reviewed.
            </p>
          </div>
        </div>
        <Badge variant="success" size="sm">Operational Normal</Badge>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-neutral-950 rounded-xl border border-neutral-200 dark:border-neutral-850 p-4 sm:p-5 shadow-2xs">
      <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-850 mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-status-warning animate-pulse" />
          <h2 className="font-serif text-sm font-medium text-neutral-950 dark:text-neutral-50">
            Attention Required
          </h2>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Critical actions pending administrator review
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Pending Orders */}
        <Link
          href="/orders"
          className="group p-3 rounded-lg border border-neutral-200 dark:border-neutral-850 bg-neutral-50 dark:bg-neutral-975 hover:border-primary dark:hover:border-primary transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-md bg-status-warning-bg dark:bg-status-warning-deep text-status-warning shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-neutral-950 dark:text-neutral-50 block truncate">
                {pendingOrdersCount} Order{pendingOrdersCount === 1 ? '' : 's'} Pending
              </span>
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate block">
                Awaiting packing &amp; dispatch
              </span>
            </div>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        {/* Low Stock Items */}
        <Link
          href="/list"
          className="group p-3 rounded-lg border border-neutral-200 dark:border-neutral-850 bg-neutral-50 dark:bg-neutral-975 hover:border-primary dark:hover:border-primary transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-md bg-status-danger-bg dark:bg-status-danger-deep text-status-danger shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-neutral-950 dark:text-neutral-50 block truncate">
                {lowStockCount} Item{lowStockCount === 1 ? '' : 's'} Low Stock
              </span>
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate block">
                Under safety buffer (&le;15)
              </span>
            </div>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        {/* Pending Reviews */}
        <Link
          href="/reviews"
          className="group p-3 rounded-lg border border-neutral-200 dark:border-neutral-850 bg-neutral-50 dark:bg-neutral-975 hover:border-primary dark:hover:border-primary transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-md bg-status-info-bg dark:bg-status-info-deep text-status-info dark:text-status-info-soft shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-neutral-950 dark:text-neutral-50 block truncate">
                {pendingReviewsCount} Review{pendingReviewsCount === 1 ? '' : 's'} Pending
              </span>
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate block">
                Needs moderation before publish
              </span>
            </div>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        {/* 2FA Security status */}
        <Link
          href="/security"
          className="group p-3 rounded-lg border border-neutral-200 dark:border-neutral-850 bg-neutral-50 dark:bg-neutral-975 hover:border-primary dark:hover:border-primary transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className={`p-2 rounded-md shrink-0 ${twoFactorEnabled ? 'bg-status-success-bg dark:bg-status-success-deep text-status-success' : 'bg-status-warning-bg dark:bg-status-warning-deep text-status-warning'}`}>
              {twoFactorEnabled ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-neutral-950 dark:text-neutral-50 block truncate">
                {twoFactorEnabled ? '2FA Active' : '2FA Protection Off'}
              </span>
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate block">
                {twoFactorEnabled ? 'Account secured' : 'Recommended for directors'}
              </span>
            </div>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>
      </div>
    </div>
  );
}
