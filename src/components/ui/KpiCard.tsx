'use client';

import React, { type ReactNode } from 'react';

export type KpiTone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const iconTones: Record<KpiTone, string> = {
  primary: 'bg-primary-100 text-primary dark:bg-primary/20 dark:text-primary-300',
  success: 'bg-status-success-bg text-status-success dark:bg-status-success-deep dark:text-status-success-soft',
  warning: 'bg-status-warning-bg text-status-warning dark:bg-status-warning-deep dark:text-status-warning-soft',
  danger: 'bg-status-danger-bg text-status-danger dark:bg-status-danger-deep dark:text-status-danger-soft',
  info: 'bg-status-info-bg text-status-info dark:bg-status-info-deep dark:text-status-info-soft',
  neutral: 'bg-canvas-muted text-ink-secondary',
};

export interface KpiCardProps {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
  icon: ReactNode;
  tone?: KpiTone;
  /** Makes the card a button (e.g. to filter the list below). */
  onClick?: () => void;
  active?: boolean;
  title?: string;
}

/** Headline figure with a tinted icon chip. Clickable when `onClick` is given. */
export const KpiCard = ({ label, value, note, icon, tone = 'neutral', onClick, active = false, title }: KpiCardProps) => {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="kpi-label">{label}</span>
        <span className={`kpi-icon ${iconTones[tone]}`} aria-hidden="true">{icon}</span>
      </div>
      <div className="space-y-1.5">
        <p className="kpi-value">{value}</p>
        {note && <p className="kpi-note">{note}</p>}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} title={title} className={`kpi kpi-interactive ${active ? 'kpi-active' : ''}`}>
        {body}
      </button>
    );
  }
  return (
    <div className="kpi" title={title}>
      {body}
    </div>
  );
};

export default KpiCard;
