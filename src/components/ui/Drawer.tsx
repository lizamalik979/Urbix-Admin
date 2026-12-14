'use client';

import React, { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface DrawerProps {
  isOpen: boolean;
  onClose?: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  width?: string;
  className?: string;
}

export const Drawer = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'max-w-xl',
  className = '',
}: DrawerProps) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex justify-end overflow-hidden h-dvh"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-espresso/50 backdrop-blur-xs transition-opacity duration-300"
      />

      {/* Drawer Panel */}
      <aside
        className={`relative w-full ${width} bg-canvas text-ink border-l border-border shadow-luxury-xl z-10 flex flex-col h-full transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${className}`}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-border flex items-center justify-between gap-4 bg-surface shrink-0">
          <div className="min-w-0 break-words">
            {title && (
              <h2 className="text-h3">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-body-sm mt-0.5">
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-icon shrink-0"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="py-3 sm:py-4 px-4 sm:px-6 border-t border-border bg-surface shrink-0 flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
};

export default Drawer;
