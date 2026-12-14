'use client';

import React, { type ReactNode } from 'react';
import { AlertTriangle, Info, OctagonAlert, CheckCircle2 } from 'lucide-react';

export type CalloutTone = 'info' | 'warning' | 'danger' | 'success';

const toneStyles: Record<CalloutTone, string> = {
  info: 'border-status-info-border bg-status-info-bg text-status-info dark:bg-status-info-deep dark:border-status-info-deep dark:text-status-info-soft',
  warning: 'border-status-warning-border bg-status-warning-bg text-status-warning dark:bg-status-warning-deep dark:border-status-warning-deep dark:text-status-warning-soft',
  danger: 'border-status-danger-border bg-status-danger-bg text-status-danger dark:bg-status-danger-deep dark:border-status-danger-deep dark:text-status-danger-soft',
  success: 'border-status-success-border bg-status-success-bg text-status-success dark:bg-status-success-deep dark:border-status-success-deep dark:text-status-success-soft',
};

const icons: Record<CalloutTone, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  danger: OctagonAlert,
  success: CheckCircle2,
};

export interface CalloutProps {
  tone?: CalloutTone;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** A tinted notice for something the admin needs to know or act on. */
export const Callout = ({ tone = 'info', title, children, action, className = '' }: CalloutProps) => {
  const Icon = icons[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`flex gap-3 rounded-xl border p-4 ${toneStyles[tone]} ${className}`}>
      <Icon className="w-5 h-5 shrink-0 mt-px" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-[15px] font-semibold leading-snug">{title}</p>
        {children && <div className="text-sm leading-relaxed text-ink-secondary dark:text-neutral-300">{children}</div>}
        {action && <div className="pt-1">{action}</div>}
      </div>
    </div>
  );
};

export default Callout;
