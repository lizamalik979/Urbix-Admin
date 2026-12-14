'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'react-toastify';

export interface CopyButtonProps {
  value: string | null | undefined;
  /** What was copied, for the toast and the button's accessible name, e.g. "Payment ID". */
  label?: string;
  className?: string;
}

/** Small icon button that copies a value and confirms with a tick. Renders nothing for an empty value. */
export const CopyButton = ({ value, label = 'Value', className = '' }: CopyButtonProps) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  if (!value) return null;

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Couldn't copy ${label.toLowerCase()}`);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`btn btn-ghost btn-icon p-1.5 text-ink-faint hover:text-ink shrink-0 ${className}`}
      title={`Copy ${label.toLowerCase()}`}
      aria-label={`Copy ${label.toLowerCase()}`}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-status-success" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
};

export default CopyButton;
