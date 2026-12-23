'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import type { LucideIcon } from 'lucide-react';
import {
  Search,
  LayoutDashboard,
  Package,
  PlusCircle,
  FolderTree,
  ShoppingBag,
  CreditCard,
  MessageSquare,
  Users,
  ShieldCheck,
  ArrowRight,
  Upload,
  Loader2,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useDebouncedCallback } from '../../hooks/useDebouncedCallback';
import {
  MAX_SEARCH_LENGTH,
  PRODUCT_SEARCH_EVENT,
  highlightName,
  highlightSku,
  matchedSku,
  searchQueryFor,
  type TextPart,
} from '../../lib/productSearch';
import type { Product, ProductImage, ProductPageResponse } from '../../types/product';

interface NavigationItem {
  id: string;
  name: string;
  href: string;
  icon: LucideIcon;
  category: string;
  /** Window event to fire as well, for a page that is already open (e.g. to open a dialog on it). */
  event?: string;
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

const NAVIGATION_ITEMS: NavigationItem[] = [
  { id: 'dashboard', name: 'Dashboard & Overview', href: '/dashboard', icon: LayoutDashboard, category: 'Navigation' },
  { id: 'orders', name: 'Orders & Fulfillment', href: '/orders', icon: ShoppingBag, category: 'Navigation' },
  { id: 'catalog', name: 'Product Catalog', href: '/list', icon: Package, category: 'Navigation' },
  { id: 'add-product', name: 'Add New Product', href: '/add', icon: PlusCircle, category: 'Navigation' },
  { id: 'import-products', name: 'Import Products from CSV (Bulk Upload)', href: '/dashboard?import=1', icon: Upload, category: 'Navigation', event: 'products:open-import' },
  { id: 'categories', name: 'Catalog Taxonomy & Categories', href: '/categories', icon: FolderTree, category: 'Navigation' },
  { id: 'transactions', name: 'Transactions & Settlements', href: '/transactions', icon: CreditCard, category: 'Navigation' },
  { id: 'reviews', name: 'Customer Reviews Moderation', href: '/reviews', icon: MessageSquare, category: 'Navigation' },
  { id: 'users', name: 'Users & Roles Management', href: '/users', icon: Users, category: 'Navigation' },
  { id: 'security', name: 'Two-Factor Authentication & Security', href: '/security', icon: ShieldCheck, category: 'Navigation' },
];

/** Products shown in the finder; the rest are one "View all" away on the products page. */
const PRODUCT_LIMIT = 6;
/** Shorter than the products page: the finder is for jumping straight to one product. */
const PRODUCT_DEBOUNCE_MS = 250;
const PRODUCT_CACHE_MS = 30_000;

/** One selectable row: a product, "view all products matching…", or a page. Arrow keys move through all of them. */
type Entry =
  | { kind: 'product'; product: Product }
  | { kind: 'all-products'; query: string; total: number }
  | { kind: 'page'; item: NavigationItem };

interface ProductResults {
  /** The query these results are for. */
  query: string;
  products: Product[];
  total: number;
}

const imageSrc = (img: ProductImage | undefined): string | undefined =>
  typeof img === 'object' && img?.src ? img.src : (img as string | undefined);

function Highlighted({ parts }: { parts: TextPart[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.match ? (
          <mark key={i} className="bg-primary-100 text-inherit rounded-[3px] px-px dark:bg-primary/30">
            {p.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        ),
      )}
    </>
  );
}

export const CommandPalette = ({ isOpen, onClose }: CommandPaletteProps) => {
  const router = useRouter();
  const { token, backendUrl, currency } = useAdminAuth();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // ---- Product search (GET /product/list?searchMode=catalog: name or SKU, best match first) ----
  const [results, setResults] = useState<ProductResults | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productError, setProductError] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef(new Map<string, { at: number; results: ProductResults }>());

  const searchProducts = useCallback(async (q: string) => {
    abortRef.current?.abort();
    const hit = cacheRef.current.get(q);
    if (hit && Date.now() - hit.at < PRODUCT_CACHE_MS) {
      setResults(hit.results);
      setLoadingProducts(false);
      setProductError(false);
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setLoadingProducts(true);
    try {
      const res = await axios.get<ProductPageResponse>(`${backendUrl}/api/v1/product/list`, {
        headers: token ? { token } : {},
        params: { search: q, searchMode: 'catalog', sort: 'relevance', page: 1, limit: PRODUCT_LIMIT },
        signal: controller.signal,
      });
      const next = { query: q, products: res.data.data || [], total: res.data.pagination?.total ?? res.data.data?.length ?? 0 };
      cacheRef.current.set(q, { at: Date.now(), results: next });
      setResults(next);
      setProductError(false);
    } catch (err) {
      if (axios.isCancel(err)) return;
      setProductError(true);
      setResults(null);
    } finally {
      if (abortRef.current === controller) setLoadingProducts(false);
    }
  }, [backendUrl, token]);

  const searchProductsSoon = useDebouncedCallback(searchProducts, PRODUCT_DEBOUNCE_MS);
  const productQuery = searchQueryFor(query);

  useEffect(() => {
    if (!isOpen) return;
    if (!productQuery) {
      searchProductsSoon.cancel();
      abortRef.current?.abort();
      setResults(null);
      setLoadingProducts(false);
      setProductError(false);
      return;
    }
    if (productQuery !== results?.query) {
      setLoadingProducts(true);
      searchProductsSoon(productQuery);
    }
    // results is read only to skip a repeat search for the query already shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productQuery, isOpen, searchProductsSoon]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setSelectedIndex(0);
      setResults(null);
      setProductError(false);
    } else {
      searchProductsSoon.cancel();
      abortRef.current?.abort();
      // Product data changes as admins work: start each opening with fresh results
      cacheRef.current.clear();
    }
  }, [isOpen, searchProductsSoon]);

  const lowered = query.trim().toLowerCase();
  const filteredItems = NAVIGATION_ITEMS.filter((item) =>
    item.name.toLowerCase().includes(lowered) ||
    item.category.toLowerCase().includes(lowered)
  );

  // Products first while searching: a name or SKU is what the finder is mostly used for
  const shownProducts = productQuery && results ? results.products : [];
  const entries: Entry[] = [
    ...shownProducts.map((product): Entry => ({ kind: 'product', product })),
    ...(productQuery && results && results.total > 0
      ? [{ kind: 'all-products', query: results.query, total: results.total } as Entry]
      : []),
    ...filteredItems.map((item): Entry => ({ kind: 'page', item })),
  ];
  const selected = Math.min(selectedIndex, Math.max(0, entries.length - 1));

  // New results start from the top
  useEffect(() => {
    setSelectedIndex(0);
  }, [results]);

  // Keep the highlighted row in view while moving with the arrow keys
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-entry="${selected}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const handleSelect = (entry: Entry) => {
    onClose();
    if (entry.kind === 'product') {
      router.push(`/product-dashboard/${entry.product._id}/marketing`);
    } else if (entry.kind === 'all-products') {
      router.push(`/list?q=${encodeURIComponent(entry.query)}`);
      // The products page may already be open: it then applies the search itself
      window.dispatchEvent(new CustomEvent(PRODUCT_SEARCH_EVENT, { detail: { query: entry.query } }));
    } else {
      router.push(entry.item.href);
      if (entry.item.event) window.dispatchEvent(new Event(entry.item.event));
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(() => (selected + 1) % Math.max(1, entries.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(() => (selected - 1 + entries.length) % Math.max(1, entries.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (entries[selected]) handleSelect(entries[selected]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!isOpen) return null;

  const rowClass = (isSelected: boolean) =>
    `w-full flex items-center justify-between gap-3 px-3 py-2 rounded-full text-sm font-medium transition-colors cursor-pointer text-left ${
      isSelected
        ? 'bg-sand dark:bg-primary/20 text-primary dark:text-primary-300 font-semibold'
        : 'text-ink hover:bg-canvas'
    }`;
  const arrow = (isSelected: boolean) => (
    <ArrowRight className={`w-3.5 h-3.5 shrink-0 transition-transform ${isSelected ? 'translate-x-0 text-primary' : 'opacity-0'}`} />
  );

  const firstPageIndex = entries.findIndex((e) => e.kind === 'page');
  const searching = Boolean(productQuery) && !productError && (loadingProducts || results?.query !== productQuery);
  const nothingFound = entries.length === 0 && !searching;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick finder"
      className="fixed inset-0 z-50 flex items-start justify-center p-3 pt-4 sm:p-4 sm:pt-20"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-espresso/50 backdrop-blur-xs transition-opacity duration-200"
      />

      {/* Palette Card */}
      <div className="relative w-full max-w-xl bg-surface border border-border rounded-xl shadow-luxury-xl overflow-hidden z-10">
        {/* Search Input Bar */}
        <div className="flex items-center px-5 py-4 border-b border-border gap-3 bg-surface">
          {searching ? (
            <Loader2 className="w-5 h-5 text-primary shrink-0 animate-spin" aria-hidden />
          ) : (
            <Search className="w-5 h-5 text-primary shrink-0" aria-hidden />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            maxLength={MAX_SEARCH_LENGTH}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search products by name or SKU, pages, actions..."
            aria-label="Search products by name or SKU, pages and actions"
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent border-none text-ink placeholder:text-ink-faint text-[15px] focus:outline-none focus:ring-0 focus:shadow-none"
          />
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] uppercase font-mono text-ink-muted bg-canvas-muted rounded-full border border-border">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div ref={listRef} className="max-h-[min(26rem,calc(100dvh-10rem))] overflow-y-auto p-2" aria-live="polite">
          {/* Products (left out when no product matches but a page does, e.g. "orders") */}
          {productQuery && !(results?.query === productQuery && results.total === 0 && !searching && filteredItems.length > 0) && (
            <div className="space-y-1 mb-1">
              <div className="nav-label px-3 py-1.5 flex items-center justify-between">
                <span>Products</span>
                {results && results.query === productQuery && results.total > 0 && (
                  <span className="normal-case tracking-normal font-normal text-ink-faint">
                    {results.total > results.products.length ? `${results.products.length} of ${results.total}` : results.total}
                  </span>
                )}
              </div>

              {productError ? (
                <div className="px-3 py-2 text-xs text-status-danger">Couldn&rsquo;t search products. Check your connection and try again.</div>
              ) : !results && searching ? (
                [...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-2 animate-pulse" aria-hidden>
                    <div className="w-8 h-8 rounded-lg bg-canvas-muted" />
                    <div className="space-y-1.5">
                      <div className="h-3 w-44 rounded-full bg-canvas-muted" />
                      <div className="h-2.5 w-28 rounded-full bg-canvas-muted" />
                    </div>
                  </div>
                ))
              ) : results && results.total === 0 && !searching ? (
                <div className="px-3 py-2 text-xs text-ink-muted">
                  No product name or SKU matches &ldquo;{productQuery}&rdquo;.
                </div>
              ) : (
                <div className={searching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                  {entries.map((entry, index) => {
                    const isSelected = index === selected;
                    if (entry.kind === 'product') {
                      const p = entry.product;
                      const skus = (p.variants ?? []).map((v) => v.sku?.trim()).filter((s): s is string => Boolean(s));
                      const sku = matchedSku(skus, results!.query) || skus[0] || '';
                      const img = imageSrc(Array.isArray(p.image) ? p.image[0] : p.image);
                      const stock = Number(p.stock ?? 0);
                      return (
                        <button
                          key={p._id}
                          type="button"
                          data-entry={index}
                          onClick={() => handleSelect(entry)}
                          onMouseMove={() => selectedIndex !== index && setSelectedIndex(index)}
                          className={rowClass(isSelected)}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-canvas-muted border border-hairline shrink-0 overflow-hidden flex items-center justify-center">
                              {img ? (
                                <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />
                              ) : (
                                <Package className="w-4 h-4 text-ink-faint" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate">
                                <Highlighted parts={highlightName(p.name, results!.query)} />
                              </div>
                              <div className="text-[11px] font-normal text-ink-muted truncate">
                                {p.category}
                                {sku && (
                                  <>
                                    <span className="mx-1 text-ink-faint">·</span>
                                    <span className="font-mono">
                                      <Highlighted parts={highlightSku(sku, results!.query)} />
                                    </span>
                                    {skus.length > 1 && <span className="ml-1 text-ink-faint">+{skus.length - 1}</span>}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-right">
                              <span className="block text-xs font-semibold text-ink tabular-nums">
                                {p.variants?.length ? <span className="font-normal text-ink-muted mr-0.5">From</span> : null}
                                {currency}{p.discount > 0 ? Math.round(p.price * (1 - p.discount / 100)) : p.price}
                              </span>
                              <span className={`block text-[10px] font-normal tabular-nums ${stock <= 0 ? 'text-status-danger' : 'text-ink-muted'}`}>
                                {stock <= 0 ? 'Out of stock' : `${stock} in stock`}
                              </span>
                            </span>
                            {arrow(isSelected)}
                          </div>
                        </button>
                      );
                    }
                    if (entry.kind === 'all-products') {
                      return (
                        <button
                          key="all-products"
                          type="button"
                          data-entry={index}
                          onClick={() => handleSelect(entry)}
                          onMouseMove={() => selectedIndex !== index && setSelectedIndex(index)}
                          className={rowClass(isSelected)}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`p-1.5 rounded-full ${isSelected ? 'bg-surface text-primary dark:text-primary-300' : 'bg-canvas-muted text-ink-muted'}`}>
                              <Search className="w-4 h-4" />
                            </div>
                            <span className="truncate">
                              {entry.total > PRODUCT_LIMIT ? `View all ${entry.total} products` : 'Show these in Products'} matching &ldquo;{entry.query}&rdquo;
                            </span>
                          </div>
                          {arrow(isSelected)}
                        </button>
                      );
                    }
                    return null;
                  })}
                </div>
              )}
            </div>
          )}

          {/* Pages and actions */}
          {filteredItems.length > 0 && (
            <div className="space-y-1">
              <div className="nav-label px-3 py-1.5">
                Navigation & Shortcuts
              </div>
              {filteredItems.map((item, i) => {
                const index = firstPageIndex + i;
                const Icon = item.icon;
                const isSelected = index === selected;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-entry={index}
                    onClick={() => handleSelect({ kind: 'page', item })}
                    onMouseMove={() => selectedIndex !== index && setSelectedIndex(index)}
                    className={rowClass(isSelected)}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`p-1.5 rounded-full ${isSelected ? 'bg-surface text-primary dark:text-primary-300' : 'bg-canvas-muted text-ink-muted'}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="truncate">{item.name}</span>
                    </div>
                    {arrow(isSelected)}
                  </button>
                );
              })}
            </div>
          )}

          {nothingFound && !productQuery && (
            <div className="py-8 text-center text-xs text-ink-muted">
              No pages or actions match &ldquo;{query}&rdquo;. Type 2 or more characters to search products.
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 border-t border-border bg-canvas flex items-center justify-between text-[11px] text-ink-muted">
          <div className="hidden sm:flex items-center gap-3">
            <span><kbd className="font-mono bg-surface px-1.5 py-0.5 rounded-full border border-border">↑</kbd> <kbd className="font-mono bg-surface px-1.5 py-0.5 rounded-full border border-border">↓</kbd> to navigate</span>
            <span><kbd className="font-mono bg-surface px-1.5 py-0.5 rounded-full border border-border">↵</kbd> to select</span>
          </div>
          <span className="font-semibold text-xs text-ink-muted">URBIX quick finder</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
