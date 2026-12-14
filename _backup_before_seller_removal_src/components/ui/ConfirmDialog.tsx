'use client';

import React, { type ReactNode } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { AlertTriangle, AlertCircle, Info } from 'lucide-react';

export type ConfirmDialogVariant = 'danger' | 'warning' | 'primary';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: ReactNode;
  description?: ReactNode;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  variant?: ConfirmDialogVariant;
  isLoading?: boolean;
}

export const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm action',
  description = 'Are you sure you want to proceed? This action may not be reversible.',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isLoading = false,
}: ConfirmDialogProps) => {
  const icons: Record<ConfirmDialogVariant, ReactNode> = {
    danger: <AlertCircle className="w-5 h-5 text-status-danger" />,
    warning: <AlertTriangle className="w-5 h-5 text-status-warning" />,
    primary: <Info className="w-5 h-5 text-primary" />,
  };

  const bgClasses: Record<ConfirmDialogVariant, string> = {
    danger: 'bg-status-danger-bg dark:bg-status-danger-deep text-status-danger',
    warning: 'bg-status-warning-bg dark:bg-status-warning-deep text-status-warning',
    primary: 'bg-primary-50 dark:bg-status-warning-deep text-primary',
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <div className="flex items-start gap-4">
        <div className={`p-3 rounded-full shrink-0 ${bgClasses[variant]}`}>
          {icons[variant]}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-serif text-base font-semibold text-neutral-950 dark:text-neutral-50">
            {title}
          </h3>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
            {description}
          </p>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-850">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={isLoading}
        >
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={variant === 'danger' ? 'danger' : 'primary'}
          size="sm"
          onClick={onConfirm}
          loading={isLoading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
};

export default ConfirmDialog;
