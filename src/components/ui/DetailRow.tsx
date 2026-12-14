'use client';

import React, { type ReactNode } from 'react';
import { CopyButton } from './CopyButton';

export interface DetailRowProps {
  label: ReactNode;
  value?: ReactNode;
  /** Shown in place of an empty value. */
  empty?: ReactNode;
  /** Adds a copy button for this text. */
  copy?: string | null;
  copyLabel?: string;
  mono?: boolean;
}

/** One label / value line in a drawer section. */
export const DetailRow = ({ label, value, empty = '—', copy, copyLabel, mono = false }: DetailRowProps) => {
  const isEmpty = value === null || value === undefined || value === '';
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-[15px]">
      <dt className="text-ink-muted shrink-0">{label}</dt>
      <dd className={`flex items-center justify-end gap-1 min-w-0 text-right ${isEmpty ? 'text-ink-faint' : 'text-ink font-medium'}`}>
        <span className={`break-all ${mono && !isEmpty ? 'font-mono text-sm' : ''}`}>{isEmpty ? empty : value}</span>
        {!isEmpty && copy && <CopyButton value={copy} label={copyLabel || (typeof label === 'string' ? label : 'Value')} />}
      </dd>
    </div>
  );
};

/** A titled card section inside a drawer. */
export const DetailSection = ({
  title,
  icon,
  action,
  children,
}: {
  title: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <section className="card p-5 sm:p-6 space-y-4">
    <div className="flex items-center justify-between gap-3">
      <h3 className="font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-ink-muted flex items-center gap-2">
        {icon}
        {title}
      </h3>
      {action}
    </div>
    {children}
  </section>
);

export default DetailRow;
