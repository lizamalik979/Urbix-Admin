'use client';

import React, { type ReactNode } from 'react';

export interface TabItem<T extends string = string> {
  id: T;
  label: ReactNode;
  count?: number;
  icon?: ReactNode;
}

export interface TabsProps<T extends string = string> {
  tabs?: TabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  variant?: 'underline' | 'pill';
  className?: string;
}

export const Tabs = <T extends string = string>({
  tabs = [],
  activeTab,
  onChange,
  variant = 'underline', // 'underline' | 'pill'
  className = '',
}: TabsProps<T>) => {
  return (
    <div
      role="tablist"
      className={`${
        variant === 'pill' ? 'segmented' : 'flex items-center gap-6 sm:gap-8 border-b border-border overflow-x-auto scrollbar-none'
      } ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;

        if (variant === 'pill') {
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`segmented-item ${isActive ? 'segmented-item-active' : 'hover:text-primary'}`}
            >
              {tab.icon && <span className="w-4 h-4 flex items-center">{tab.icon}</span>}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`text-[11px] min-w-5 px-1.5 py-0.5 rounded-full font-bold ${
                    isActive ? 'bg-primary text-primary-foreground' : 'bg-sand text-ink dark:bg-neutral-850 dark:text-neutral-200'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        }

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-2 h-12 text-[15px] font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer -mb-px ${
              isActive
                ? 'border-primary text-primary dark:text-primary-300'
                : 'border-transparent text-ink hover:text-primary'
            }`}
          >
            {tab.icon && <span className="w-4 h-4">{tab.icon}</span>}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`text-[11px] min-w-5 px-1.5 py-0.5 rounded-full font-bold ${
                  isActive ? 'bg-amber text-espresso' : 'bg-sand text-ink dark:bg-neutral-850 dark:text-neutral-200'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default Tabs;
