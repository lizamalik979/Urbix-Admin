'use client';

import React, { type ReactNode } from 'react';

export interface LineTabItem<T extends string> {
  value: T;
  label: ReactNode;
  /** Shown as a pill after the label; omit while unknown. */
  count?: number;
}

export interface LineTabsProps<T extends string> {
  items: LineTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

/** Underlined tab strip with optional counts; scrolls sideways on narrow screens. */
export function LineTabs<T extends string>({ items, value, onChange, ariaLabel, className = '' }: LineTabsProps<T>) {
  return (
    <div className={`tabs-line ${className}`} role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={`tab-line ${active ? 'tab-line-active' : ''}`}
          >
            <span>{item.label}</span>
            {item.count !== undefined && <span className="tab-count">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export default LineTabs;
