'use client';

import React, { type ReactNode } from 'react';
import Link from 'next/link';

export interface Breadcrumb {
  label: ReactNode;
  href?: string;
}

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Small uppercase label above the title, e.g. "ORDER HISTORY". */
  eyebrow?: ReactNode;
  breadcrumbs?: Breadcrumb[];
  actions?: ReactNode;
  badge?: ReactNode;
  className?: string;
}

/** Page heading in the storefront section style: eyebrow + rule, then a 32px Outfit title. */
export const PageHeader = ({
  title,
  subtitle,
  eyebrow,
  breadcrumbs = [],
  actions = null,
  badge = null,
  className = '',
}: PageHeaderProps) => {
  return (
    <header className={`mb-6 sm:mb-8 space-y-3 ${className}`}>
      {breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <span className="text-ink-faint">/</span>}
              {crumb.href ? (
                <Link href={crumb.href} className="hover:text-primary transition-colors">
                  {crumb.label}
                </Link>
              ) : (
                <span className="font-semibold">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-2 min-w-0">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-h1 break-words min-w-0">{title}</h1>
            {badge && <div>{badge}</div>}
          </div>
          {subtitle && <p className="text-body max-w-2xl">{subtitle}</p>}
        </div>

        {actions && <div className="flex items-center flex-wrap gap-2.5 sm:shrink-0">{actions}</div>}
      </div>
    </header>
  );
};

export default PageHeader;
