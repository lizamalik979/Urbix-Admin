'use client';

import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { ChevronDown, Download, Layers, Tag } from 'lucide-react';
import { Button } from '../ui';
import { describeCsvFailure, downloadProductCsv } from '../../lib/productCsvApi';
import { plural } from '../../lib/productCsv';

export interface ProductExportButtonProps {
  backendUrl: string;
  token: string;
  /** The products page's category filter. When set, the button offers "this category" or "everything". */
  category?: string | null;
  totalProducts?: number;
}

/**
 * Downloads the catalogue as a CSV in the import format (with productId and version), so it can be edited in
 * a spreadsheet and uploaded again through the import.
 */
export default function ProductExportButton({ backendUrl, token, category, totalProducts }: ProductExportButtonProps) {
  const [exporting, setExporting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const runExport = async (onlyCategory: string | null) => {
    setMenuOpen(false);
    setExporting(true);
    try {
      const { count, skipped } = await downloadProductCsv(
        backendUrl,
        token,
        'bulk-export',
        onlyCategory ? { category: onlyCategory } : undefined,
      );
      const scope = onlyCategory ? ` in ${onlyCategory}` : '';
      if (count === 0) {
        toast.info(`No products${scope} to export. The file has the column headers only.`);
      } else if (skipped) {
        toast.warning(
          `Exported ${count !== null ? plural(count, 'product') : 'the products'}${scope}. ` +
            `${plural(skipped, 'product')} couldn't be exported as CSV (older products without variants, or more than 3 options); edit those in the product form.`,
          { autoClose: false },
        );
      } else {
        toast.success(`Exported ${count !== null ? plural(count, 'product') : 'the products'}${scope}`);
      }
    } catch (err) {
      const failure = await describeCsvFailure(err, 'Export failed');
      toast.error(failure.message);
    } finally {
      setExporting(false);
    }
  };

  const icon = <Download className="w-4 h-4" />;

  if (!category) {
    return (
      <Button
        variant="secondary"
        size="md"
        icon={icon}
        loading={exporting}
        onClick={() => runExport(null)}
        title="Download every product as a CSV you can edit and import again"
      >
        Export
      </Button>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant="secondary"
        size="md"
        icon={icon}
        loading={exporting}
        onClick={() => setMenuOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        iconRight={<ChevronDown className={`w-4 h-4 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />}
      >
        Export
      </Button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 z-40 w-72 bg-surface border border-border rounded-2xl shadow-luxury-lg p-1.5 animate-fadeIn"
        >
          <MenuItem
            icon={<Tag className="w-4 h-4" />}
            title={`Only ${category}`}
            hint="The category you're filtering by"
            onClick={() => runExport(category)}
          />
          <MenuItem
            icon={<Layers className="w-4 h-4" />}
            title="All products"
            hint={totalProducts !== undefined ? `The whole catalogue, ${plural(totalProducts, 'product')}` : 'The whole catalogue'}
            onClick={() => runExport(null)}
          />
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon, title, hint, onClick }: { icon: React.ReactNode; title: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-canvas focus-visible:bg-canvas outline-none transition-colors cursor-pointer"
    >
      <span className="mt-0.5 text-ink-muted shrink-0">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink truncate">{title}</span>
        <span className="block text-xs text-ink-muted">{hint}</span>
      </span>
    </button>
  );
}
