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
      <div className="card px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 bg-status-success-bg dark:bg-status-success-deep text-status-success dark:text-status-success-soft rounded-full shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-h4 text-sm">
              All Mission Control operations clear
            </h3>
            <p className="text-xs font-body text-ink-muted">
              No backlogged orders, healthy stock inventory, all customer reviews reviewed.
            </p>
          </div>
        </div>
        <Badge variant="success" size="sm">Operational Normal</Badge>
      </div>
    );
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between pb-3.5 border-b border-border mb-4">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="w-2 h-2 rounded-full bg-amber animate-pulse" />
          <h2 className="text-h4">
            Attention Required
          </h2>
          <span className="text-xs font-body text-ink-muted">
            Critical actions pending administrator review
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-3">
        {/* Pending Orders */}
        <Link
          href="/orders"
          className="group p-3 pr-4 rounded-lg border border-border bg-canvas hover:border-primary hover:bg-surface transition-all flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-full bg-status-warning-bg dark:bg-status-warning-deep text-status-warning dark:text-status-warning-soft shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-heading text-sm font-semibold text-ink block truncate">
                {pendingOrdersCount} Order{pendingOrdersCount === 1 ? '' : 's'} Pending
              </span>
              <span className="text-[11px] font-body text-ink-muted truncate block">
                Placed, not yet delivered
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-ink-faint group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        {/* Low Stock Items */}
        <Link
          href="/list"
          className="group p-3 pr-4 rounded-lg border border-border bg-canvas hover:border-primary hover:bg-surface transition-all flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-full bg-status-danger-bg dark:bg-status-danger-deep text-status-danger dark:text-status-danger-soft shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-heading text-sm font-semibold text-ink block truncate">
                {lowStockCount} Item{lowStockCount === 1 ? '' : 's'} Low Stock
              </span>
              <span className="text-[11px] font-body text-ink-muted truncate block">
                Under safety buffer (&le;15)
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-ink-faint group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        {/* Pending Reviews */}
        <Link
          href="/reviews"
          className="group p-3 pr-4 rounded-lg border border-border bg-canvas hover:border-primary hover:bg-surface transition-all flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-full bg-status-info-bg dark:bg-status-info-deep text-status-info dark:text-status-info-soft shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-heading text-sm font-semibold text-ink block truncate">
                {pendingReviewsCount} Review{pendingReviewsCount === 1 ? '' : 's'} Pending
              </span>
              <span className="text-[11px] font-body text-ink-muted truncate block">
                Needs moderation before publish
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-ink-faint group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        {/* 2FA Security status */}
        <Link
          href="/security"
          className="group p-3 pr-4 rounded-lg border border-border bg-canvas hover:border-primary hover:bg-surface transition-all flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className={`p-2.5 rounded-full shrink-0 ${twoFactorEnabled ? 'bg-status-success-bg dark:bg-status-success-deep text-status-success dark:text-status-success-soft' : 'bg-status-warning-bg dark:bg-status-warning-deep text-status-warning dark:text-status-warning-soft'}`}>
              {twoFactorEnabled ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <span className="font-heading text-sm font-semibold text-ink block truncate">
                {twoFactorEnabled ? '2FA Active' : '2FA Protection Off'}
              </span>
              <span className="text-[11px] font-body text-ink-muted truncate block">
                {twoFactorEnabled ? 'Account secured' : 'Recommended for directors'}
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-ink-faint group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>
      </div>
    </div>
  );
}
