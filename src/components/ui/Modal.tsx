'use client';

import React, { useEffect, type ReactNode } from 'react';

export interface ModalProps {
  isOpen: boolean;
  onClose?: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  maxWidth?: string;
  className?: string;
}

export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
  className = '',
}: ModalProps) => {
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

  const hasHeader = Boolean(title || subtitle);
  const closeButton = (
    <button
      type="button"
      onClick={onClose}
      className="btn btn-ghost btn-icon shrink-0"
      aria-label="Close dialog"
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-espresso/60 backdrop-blur-xs transition-opacity duration-300"
      />

      {/* Modal Dialog Card */}
      <div
        className={`relative w-full ${maxWidth} max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] flex flex-col bg-surface text-ink border border-border rounded-xl shadow-luxury-xl z-10 overflow-hidden transform transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] scale-100 ${className}`}
      >
        {/* Header. Without a title the close button floats in the top-right corner instead of taking a whole bar;
            the content's first row should leave room for it (see ConfirmDialog). */}
        {hasHeader ? (
          <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-border flex items-center justify-between gap-4 bg-surface shrink-0">
            <div className="min-w-0 break-words">
              {title && (
                <h3 className="text-h3">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-body-sm mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>

            {closeButton}
          </div>
        ) : (
          <div className="absolute top-2 right-2 z-10">{closeButton}</div>
        )}

        {/* Content */}
        <div className="p-4 sm:p-6 flex-1 min-h-0 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Modal;
