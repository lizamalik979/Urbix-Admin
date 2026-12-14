'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  Package,
  ArrowUpRight,
  Copy,
  TriangleAlert,
  Plus,
  Star,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import CategoryModal from '../../components/CategoryModal';
import { Button, EmptyState, ConfirmDialog, PageHeader, Drawer } from '../../components/ui';
import type { ApiError, ApiPagination } from '../../types';
import type { Category, CategoryApiResponse, CategoryDraft } from '../../types/category';
import type { Product, ProductImage } from '../../types/product';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type CategoryIconSize = 'sm' | 'md' | 'lg';
type SortOption = 'name' | 'most' | 'least';
type StockFilter = 'all' | 'in' | 'low' | 'out';

interface ProductListResponse {
  success: boolean;
  message?: string;
  data?: Product[] | { products?: Product[] };
  pagination?: ApiPagination;
}

interface CategoryStats {
  products: Product[];
  total: number;
  inStock: number;
  low: number;
  out: number;
  units: number;
  minPrice: number | null;
  maxPrice: number | null;
}

// Same rules as the products page
const LOW_STOCK = 10;
const stockOf = (p: Product): number => (p.stock !== undefined ? Number(p.stock) : 50);
const salePrice = (p: Product): number => (p.discount > 0 ? Math.round(p.price * (1 - p.discount / 100)) : p.price);
const imageSrc = (img: ProductImage | undefined): string | undefined =>
  typeof img === 'object' && img?.src ? img.src : (img as string | undefined);
const firstImage = (p: Product) => imageSrc(Array.isArray(p.image) ? p.image[0] : undefined);

/** Products reference categories by name, not id. */
const categoryKey = (name?: string) => (name ?? '').trim().toLowerCase();

function buildStats(products: Product[]): CategoryStats {
  let inStock = 0, low = 0, out = 0, units = 0;
  let minPrice: number | null = null, maxPrice: number | null = null;
  for (const p of products) {
    const s = stockOf(p);
    units += Math.max(s, 0);
    if (s <= 0) out++;
    else if (s <= LOW_STOCK) low++;
    else inStock++;
    const price = salePrice(p);
    if (minPrice === null || price < minPrice) minPrice = price;
    if (maxPrice === null || price > maxPrice) maxPrice = price;
  }
  return { products, total: products.length, inStock, low, out, units, minPrice, maxPrice };
}

const EMPTY_STATS = buildStats([]);

const formatDate = (value?: string) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/* ------------------------------------------------------------------ */
/* Small components                                                    */
/* ------------------------------------------------------------------ */

// Image → emoji → initial letter
function CategoryIcon({ category, size = 'md' }: { category: Category; size?: CategoryIconSize }) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizes: Record<CategoryIconSize, string> = {
    sm: 'w-8 h-8 text-sm rounded-lg',
    md: 'w-12 h-12 text-xl rounded-xl',
    lg: 'w-20 h-20 text-3xl rounded-2xl',
  };
  const box = `${sizes[size]} shrink-0 flex items-center justify-center select-none border border-border bg-surface`;

  if (category.image && !imgFailed) {
    return <img src={category.image} alt="" className={`${box} object-contain p-1`} onError={() => setImgFailed(true)} />;
  }
  return (
    <div className={`${box} ${category.emoji ? '' : 'font-heading font-semibold text-primary dark:text-primary-300'}`}>
      {category.emoji || category.name?.charAt(0)?.toUpperCase() || '?'}
    </div>
  );
}

/** Large cover art for a category card. */
function CategoryCover({ category }: { category: Category }) {
  const [failed, setFailed] = useState(false);
  if (category.image && !failed) {
    return (
      <img
        src={category.image}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain p-5 mix-blend-multiply dark:mix-blend-normal transition-transform duration-300 group-hover:scale-105"
      />
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center font-heading text-5xl font-semibold text-primary/70 dark:text-primary-300">
      {category.emoji || category.name?.charAt(0)?.toUpperCase() || '?'}
    </div>
  );
}

function ProductThumb({ src, alt, className = 'w-11 h-11 rounded-lg' }: { src?: string; alt?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`${className} bg-canvas-muted border border-border shrink-0 overflow-hidden flex items-center justify-center`}>
      {src && !failed ? (
        <img src={src} alt={alt} loading="lazy" className="w-full h-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <Package className="w-4 h-4 text-ink-faint" />
      )}
    </div>
  );
}

/** Overlapping round thumbnails of the first few products in a category. */
function ProductStack({ products }: { products: Product[] }) {
  const shown = products.slice(0, 4);
  const extra = products.length - shown.length;
  if (!shown.length) return null;
  return (
    <div className="flex -space-x-2">
      {shown.map((p) => (
        <ProductThumb key={p._id} src={firstImage(p)} alt={p.name} className="w-8 h-8 rounded-full ring-2 ring-surface" />
      ))}
      {extra > 0 && (
        <div className="w-8 h-8 rounded-full ring-2 ring-surface bg-canvas-muted border border-border flex items-center justify-center text-[10px] font-semibold text-ink-secondary tabular-nums">
          +{extra}
        </div>
      )}
    </div>
  );
}

function StockDot({ tone }: { tone: 'success' | 'warning' | 'danger' }) {
  const color = { success: 'bg-status-success', warning: 'bg-status-warning', danger: 'bg-status-danger' }[tone];
  return <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${color}`} />;
}

/** Proportional in/low/out bar. */
function StockBar({ stats }: { stats: CategoryStats }) {
  if (!stats.total) return <div className="h-1.5 rounded-full bg-canvas-muted" />;
  const pct = (n: number) => `${(n / stats.total) * 100}%`;
  return (
    <div className="flex h-1.5 rounded-full overflow-hidden bg-canvas-muted" aria-hidden>
      <div className="bg-status-success" style={{ width: pct(stats.inStock) }} />
      <div className="bg-status-warning" style={{ width: pct(stats.low) }} />
      <div className="bg-status-danger" style={{ width: pct(stats.out) }} />
    </div>
  );
}

function IconButton({
  onClick,
  title,
  danger,
  children,
}: {
  onClick: (e: React.MouseEvent) => void;
  title: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`p-2 rounded-full bg-surface/90 backdrop-blur border border-border text-ink-muted shadow-luxury-sm transition cursor-pointer ${
        danger ? 'hover:text-status-danger hover:border-status-danger-border' : 'hover:text-primary hover:border-primary/40'
      }`}
    >
      {children}
    </button>
  );
}

function StatTile({ label, value, tone }: { label: string; value: React.ReactNode; tone?: 'success' | 'warning' | 'danger' }) {
  return (
    <div className="card px-4 py-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
        {tone && <StockDot tone={tone} />}
        {label}
      </div>
      <div className="font-heading text-xl font-semibold text-ink tabular-nums mt-1">{value}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function CategoriesPage() {
  const { backendUrl, token, currency } = useAdminAuth();
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [productsLoaded, setProductsLoaded] = useState(false);
  // Catalog size reported by the API; if larger than what we loaded, counts are partial
  const [catalogTotal, setCatalogTotal] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('name');

  // Detail drawer
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [drawerSearch, setDrawerSearch] = useState('');
  const [drawerFilter, setDrawerFilter] = useState<StockFilter>('all');

  // Modal / dialog state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<CategoryDraft | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await axios.get<CategoryApiResponse<Category[]>>(`${backendUrl}/api/v1/category`);
      if (res.data.success && Array.isArray(res.data.data)) {
        setCategories(res.data.data);
      } else {
        toast.error(res.data.message || 'Failed to fetch categories');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || 'Could not load categories');
    }
  }, [backendUrl]);

  // The whole catalog comes back unpaginated, so counts computed here are exact.
  const fetchProducts = useCallback(async () => {
    try {
      const res = await axios.get<ProductListResponse>(`${backendUrl}/api/v1/product/list`, {
        headers: token ? { token } : {},
      });
      if (res.data.success) {
        const items = Array.isArray(res.data.data) ? res.data.data : res.data.data?.products || [];
        setProducts(items);
        setCatalogTotal(res.data.pagination?.total ?? items.length);
        setProductsLoaded(true);
      }
    } catch (err) {
      const error = err as ApiError;
      console.warn('Failed to load products for category counts:', error.message);
    }
  }, [backendUrl, token]);

  const refresh = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchCategories(), fetchProducts()]);
    setLoading(false);
  }, [fetchCategories, fetchProducts]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // "/" focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Group products under their category (matched by name)
  const { statsByCategory, orphanProducts } = useMemo(() => {
    const known = new Set(categories.map((c) => categoryKey(c.name)));
    const groups = new Map<string, Product[]>();
    const orphans: Product[] = [];
    for (const p of products) {
      const key = categoryKey(p.category);
      if (!known.has(key)) {
        orphans.push(p);
        continue;
      }
      const list = groups.get(key);
      if (list) list.push(p);
      else groups.set(key, [p]);
    }
    const stats = new Map<string, CategoryStats>();
    for (const c of categories) {
      const list = (groups.get(categoryKey(c.name)) ?? []).sort((a, b) => a.name.localeCompare(b.name));
      stats.set(c._id, buildStats(list));
    }
    return { statsByCategory: stats, orphanProducts: orphans };
  }, [categories, products]);

  const statsFor = useCallback((c: Category) => statsByCategory.get(c._id) ?? EMPTY_STATS, [statsByCategory]);

  const query = searchTerm.trim().toLowerCase();
  const visibleCategories = useMemo(() => {
    const filtered = query
      ? categories.filter((c) => [c.name, c.slug, c.description].some((v) => v?.toLowerCase().includes(query)))
      : categories;
    return [...filtered].sort((a, b) => {
      if (sortBy === 'most') return statsFor(b).total - statsFor(a).total || a.name.localeCompare(b.name);
      if (sortBy === 'least') return statsFor(a).total - statsFor(b).total || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
  }, [categories, query, sortBy, statsFor]);

  const viewing = viewingId ? categories.find((c) => c._id === viewingId) ?? null : null;
  const viewingStats = viewing ? statsFor(viewing) : EMPTY_STATS;

  const drawerProducts = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    return viewingStats.products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q)) return false;
      const s = stockOf(p);
      if (drawerFilter === 'in') return s > LOW_STOCK;
      if (drawerFilter === 'low') return s > 0 && s <= LOW_STOCK;
      if (drawerFilter === 'out') return s <= 0;
      return true;
    });
  }, [viewingStats, drawerSearch, drawerFilter]);

  const totalAssigned = products.length - orphanProducts.length;
  const emptyCount = productsLoaded ? categories.filter((c) => statsFor(c).total === 0).length : 0;

  /* ---------------- actions ---------------- */

  const openView = (category: Category) => {
    setDrawerSearch('');
    setDrawerFilter('all');
    setViewingId(category._id);
  };

  const closeView = useCallback(() => {
    // Esc inside the edit modal / confirm dialog shouldn't also close the drawer underneath
    if (isModalOpen || categoryToDelete) return;
    setViewingId(null);
  }, [isModalOpen, categoryToDelete]);

  const handleCategorySaved = (saved: Category) => {
    if (saved?._id) {
      setCategories((prev) => {
        const index = prev.findIndex((c) => c._id === saved._id);
        if (index >= 0) {
          const next = [...prev];
          next[index] = saved;
          return next;
        }
        return [...prev, saved];
      });
    }
    fetchCategories();
  };

  const openCreate = () => {
    setSelectedCategory(null);
    setIsModalOpen(true);
  };

  const openEdit = (category: Category) => {
    setSelectedCategory(category);
    setIsModalOpen(true);
  };

  const confirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    try {
      setDeleteLoading(true);
      const res = await axios.delete<CategoryApiResponse<unknown>>(`${backendUrl}/api/v1/category/${categoryToDelete._id}`, {
        headers: { token },
      });
      if (res.data.success) {
        toast.success(`Category '${categoryToDelete.name}' deleted`);
        if (viewingId === categoryToDelete._id) setViewingId(null);
        setCategoryToDelete(null);
        await fetchCategories();
      } else {
        toast.error(res.data.message || 'Deletion failed');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || 'Failed to delete category', { autoClose: 6000 });
    } finally {
      setDeleteLoading(false);
    }
  };

  const copySlug = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(`/${slug}`);
      toast.success('Slug copied', { autoClose: 1500 });
    } catch {
      // Clipboard can be unavailable on insecure origins
    }
  };

  const openProductEdit = (product: Product) => {
    // Same hand-off the products page uses, so the edit page doesn't need to refetch
    try {
      sessionStorage.setItem(`edit-product:${product._id}`, JSON.stringify(product));
    } catch {
      /* storage unavailable: the edit page loads the product itself */
    }
    router.push(`/list/edit/${product._id}`);
  };

  const priceRange = (s: CategoryStats) => {
    if (s.minPrice === null || s.maxPrice === null) return null;
    return s.minPrice === s.maxPrice
      ? `${currency}${s.minPrice}`
      : `${currency}${s.minPrice} – ${currency}${s.maxPrice}`;
  };

  /* ---------------- render ---------------- */

  const renderCard = (item: Category) => {
    const stats = statsFor(item);
    const range = priceRange(stats);
    return (
      <article key={item._id} className="group card card-hover overflow-hidden flex flex-col hover:-translate-y-0.5 relative">
        {/* Cover */}
        <div className="relative h-40 bg-gradient-to-b from-canvas-subtle to-canvas-muted overflow-hidden">
          <button
            type="button"
            onClick={() => openView(item)}
            className="absolute inset-0 cursor-pointer"
            aria-label={`View ${item.name}`}
          >
            <CategoryCover category={item} />
          </button>

          <span className="absolute top-3 left-3 badge badge-tertiary px-2.5 py-0.5 text-[11px] shadow-luxury-sm tabular-nums pointer-events-none">
            {productsLoaded ? `${stats.total} product${stats.total === 1 ? '' : 's'}` : '…'}
          </span>

          <div className="absolute top-3 right-3 flex items-center gap-1.5 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition">
            <IconButton title="Edit category" onClick={() => openEdit(item)}>
              <Pencil className="w-3.5 h-3.5" />
            </IconButton>
            <IconButton title="Delete category" danger onClick={() => setCategoryToDelete(item)}>
              <Trash2 className="w-3.5 h-3.5" />
            </IconButton>
          </div>

          {stats.total > 0 && (
            <div className="absolute bottom-3 right-3 pointer-events-none">
              <ProductStack products={stats.products} />
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-col flex-1 p-5 gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <button
              type="button"
              onClick={() => openView(item)}
              className="font-heading text-lg font-semibold text-ink text-left leading-snug truncate cursor-pointer hover:text-primary transition-colors"
              title={item.name}
            >
              {item.name}
            </button>
            {range && <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap">{range}</span>}
          </div>
          <span className="font-mono text-[11px] text-ink-faint truncate">/{item.slug}</span>
          {item.description ? (
            <p className="text-sm text-ink-muted line-clamp-2 mt-1">{item.description}</p>
          ) : (
            <p className="text-sm text-ink-faint italic mt-1">No description</p>
          )}

          <div className="mt-auto pt-4 space-y-2.5">
            <StockBar stats={stats} />
            <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
              {stats.total > 0 ? (
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="inline-flex items-center gap-1.5"><StockDot tone="success" />{stats.inStock} in stock</span>
                  {stats.low > 0 && <span className="inline-flex items-center gap-1.5"><StockDot tone="warning" />{stats.low} low</span>}
                  {stats.out > 0 && <span className="inline-flex items-center gap-1.5"><StockDot tone="danger" />{stats.out} out</span>}
                </div>
              ) : (
                <span className="text-ink-faint">{productsLoaded ? 'No products yet' : 'Loading products…'}</span>
              )}
              <button
                type="button"
                onClick={() => openView(item)}
                className="inline-flex items-center gap-1 font-semibold text-primary dark:text-primary-300 hover:underline cursor-pointer shrink-0"
              >
                View <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  const deleteCount = categoryToDelete ? statsFor(categoryToDelete).total : 0;

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        title="Categories"
        subtitle="Organise your catalog into product categories."
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Catalog', href: '/list' },
          { label: 'Categories' },
        ]}
        actions={
          <Button variant="primary" size="sm" onClick={openCreate}>
            + New category
          </Button>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
          <input
            ref={searchRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setSearchTerm('')}
            placeholder="Search all categories"
            className="form-input form-input-sm pl-11 pr-12"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border border-border bg-surface text-[11px] text-ink-muted font-body">
            /
          </kbd>
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="form-input form-input-sm w-auto font-medium text-ink-secondary cursor-pointer"
          aria-label="Sort categories"
        >
          <option value="name">Name A–Z</option>
          <option value="most">Most products</option>
          <option value="least">Fewest products</option>
        </select>

        <div className="flex items-center gap-3 sm:ml-auto text-xs text-ink-muted">
          <span>
            <span className="font-semibold text-ink">{categories.length}</span> categor{categories.length === 1 ? 'y' : 'ies'}
            {productsLoaded && (
              <>
                {' · '}
                <span className="font-semibold text-ink">{totalAssigned}</span> product{totalAssigned === 1 ? '' : 's'}
                {emptyCount > 0 && <> · {emptyCount} empty</>}
              </>
            )}
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            title="Refresh"
            aria-label="Refresh"
            className="btn btn-ghost btn-icon p-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {catalogTotal !== null && catalogTotal > products.length && (
        <div className="card-muted px-5 py-3 text-xs text-ink-muted">
          Counts are based on the newest <strong className="text-ink">{products.length}</strong> of{' '}
          <strong className="text-ink">{catalogTotal}</strong> products the API returned.
        </div>
      )}

      {/* Products whose category name doesn't match any category */}
      {orphanProducts.length > 0 && (
        <div className="card-muted px-5 py-3 text-xs text-ink-muted flex items-start gap-2">
          <TriangleAlert className="w-4 h-4 text-status-warning shrink-0 mt-px" />
          <span>
            <strong className="text-ink">{orphanProducts.length}</strong> product{orphanProducts.length === 1 ? '' : 's'} use a category
            that doesn&apos;t exist here (
            {Array.from(new Set(orphanProducts.map((p) => p.category?.trim() || 'blank'))).slice(0, 4).join(', ')}
            ). Create a matching category or{' '}
            <Link href="/list" className="font-semibold text-primary dark:text-primary-300 hover:underline">
              reassign them
            </Link>
            .
          </span>
        </div>
      )}

      {loading && categories.length === 0 ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card overflow-hidden animate-pulse">
              <div className="h-40 bg-canvas-muted" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-1/2 rounded bg-canvas-muted" />
                <div className="h-3 w-full rounded bg-canvas-muted" />
                <div className="h-3 w-3/4 rounded bg-canvas-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          className="max-w-xl my-10"
          title="No categories yet"
          description="Create your first product category to organise your products."
          actionLabel="+ New category"
          onAction={openCreate}
        />
      ) : visibleCategories.length === 0 ? (
        <EmptyState
          className="max-w-xl my-10"
          title="No matches"
          description={`No category matches “${searchTerm.trim()}”. Try a different name or slug.`}
          actionLabel="Clear search"
          onAction={() => setSearchTerm('')}
        />
      ) : (
        <>
          {query && (
            <p className="text-sm text-ink-muted">
              {visibleCategories.length} result{visibleCategories.length === 1 ? '' : 's'} for{' '}
              <span className="text-ink font-medium">“{searchTerm.trim()}”</span>
            </p>
          )}
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {visibleCategories.map(renderCard)}
            {!query && (
              <button
                type="button"
                onClick={openCreate}
                className="rounded-xl border-2 border-dashed border-border min-h-[280px] flex flex-col items-center justify-center gap-2 text-ink-muted hover:text-primary hover:border-primary/40 hover:bg-primary-50/40 dark:hover:bg-canvas-muted transition cursor-pointer"
              >
                <span className="w-11 h-11 rounded-full border border-current flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </span>
                <span className="text-sm font-semibold">New category</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* Category detail drawer */}
      <Drawer
        isOpen={Boolean(viewing)}
        onClose={closeView}
        width="max-w-2xl"
        title={viewing?.name}
        subtitle={
          viewing && (
            <button
              type="button"
              onClick={() => copySlug(viewing.slug)}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-faint hover:text-ink transition cursor-pointer"
              title="Copy slug"
            >
              /{viewing.slug} <Copy className="w-3 h-3" />
            </button>
          )
        }
        footer={
          viewing && (
            <>
              <Button
                variant="danger"
                size="sm"
                className="mr-auto"
                onClick={() => setCategoryToDelete(viewing)}
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </Button>
              {viewingStats.total > 0 && (
                <Link
                  href={`/list?category=${encodeURIComponent(viewing.name)}`}
                  className="btn btn-secondary btn-sm"
                >
                  Open in Products <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
              <Button variant="primary" size="sm" onClick={() => openEdit(viewing)}>
                <Pencil className="w-3.5 h-3.5" /> Edit category
              </Button>
            </>
          )
        }
      >
        {viewing && (
          <>
            {/* Info */}
            <section className="flex gap-5">
              <CategoryIcon category={viewing} size="lg" />
              <div className="min-w-0 space-y-2">
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {viewing.description || <span className="italic text-ink-faint">No description</span>}
                </p>
                <p className="text-xs text-ink-faint">
                  Created {formatDate(viewing.createdAt)} · Updated {formatDate(viewing.updatedAt)}
                </p>
              </div>
            </section>

            {/* Stats */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatTile label="Products" value={viewingStats.total} />
              <StatTile label="In stock" value={viewingStats.inStock} tone="success" />
              <StatTile label="Low stock" value={viewingStats.low} tone="warning" />
              <StatTile label="Out" value={viewingStats.out} tone="danger" />
            </section>
            {viewingStats.total > 0 && (
              <p className="text-xs text-ink-muted -mt-3">
                {viewingStats.units.toLocaleString()} units on hand · prices {priceRange(viewingStats)}
              </p>
            )}

            {/* Products */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="nav-label text-ink-muted">Products · {viewingStats.total}</h3>
                <Link href="/add" className="text-xs font-semibold text-primary dark:text-primary-300 hover:underline">
                  + Add product
                </Link>
              </div>

              {viewingStats.total === 0 ? (
                <div className="card-muted px-6 py-10 text-center">
                  <Package className="w-8 h-8 mx-auto text-ink-faint stroke-[1.25]" />
                  <p className="text-sm font-semibold text-ink mt-3">No products in this category yet</p>
                  <p className="text-xs text-ink-muted mt-1">
                    Products appear here when their category is set to “{viewing.name}”.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-muted" />
                      <input
                        type="text"
                        value={drawerSearch}
                        onChange={(e) => setDrawerSearch(e.target.value)}
                        placeholder={`Search ${viewingStats.total} products`}
                        className="form-input form-input-sm pl-9"
                      />
                    </div>
                    <div className="flex gap-1 p-1 rounded-full border border-border bg-surface text-xs font-semibold">
                      {(
                        [
                          ['all', 'All'],
                          ['in', 'In stock'],
                          ['low', 'Low'],
                          ['out', 'Out'],
                        ] as [StockFilter, string][]
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setDrawerFilter(key)}
                          className={`px-3 py-1 rounded-full transition cursor-pointer ${
                            drawerFilter === key ? 'bg-tertiary text-tertiary-foreground dark:bg-neutral-50 dark:text-neutral-950' : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {drawerProducts.length === 0 ? (
                    <p className="text-sm text-ink-muted text-center py-8">No products match these filters.</p>
                  ) : (
                    <ul className="card divide-y divide-border overflow-hidden">
                      {drawerProducts.map((p) => {
                        const stock = stockOf(p);
                        const isOut = stock <= 0;
                        const isLow = !isOut && stock <= LOW_STOCK;
                        return (
                          <li key={p._id} className="group/row flex items-center gap-3 px-4 py-3 hover:bg-primary-50/60 dark:hover:bg-canvas-muted transition-colors">
                            <ProductThumb src={firstImage(p)} alt={p.name} />
                            <Link href={`/list?insights=${p._id}`} className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-ink truncate group-hover/row:text-primary transition-colors">
                                  {p.name}
                                </span>
                                {p.bestseller && <Star className="w-3 h-3 shrink-0 text-status-warning fill-current" aria-label="Bestseller" />}
                              </span>
                              <span className="flex items-center gap-2 text-xs tabular-nums mt-0.5">
                                <span className="font-semibold text-ink">{currency}{salePrice(p)}</span>
                                {p.discount > 0 && (
                                  <>
                                    <span className="text-ink-faint line-through">{currency}{p.price}</span>
                                    <span className="text-status-success font-semibold">−{p.discount}%</span>
                                  </>
                                )}
                              </span>
                            </Link>
                            <span
                              className={`badge px-2.5 py-0.5 tabular-nums ${isOut ? 'badge-danger' : isLow ? 'badge-warning' : 'badge-success'}`}
                            >
                              <StockDot tone={isOut ? 'danger' : isLow ? 'warning' : 'success'} />
                              {isOut ? 'Out' : `${stock}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => openProductEdit(p)}
                              title="Edit product"
                              aria-label={`Edit ${p.name}`}
                              className="p-2 rounded-full text-ink-muted hover:text-primary hover:bg-primary-50 dark:hover:bg-canvas transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </section>
          </>
        )}
      </Drawer>

      <CategoryModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedCategory(null);
        }}
        category={selectedCategory}
        onSuccess={handleCategorySaved}
        onSaved={handleCategorySaved}
      />

      <ConfirmDialog
        isOpen={Boolean(categoryToDelete)}
        onClose={() => setCategoryToDelete(null)}
        onConfirm={confirmDeleteCategory}
        title="Delete category"
        description={
          deleteCount > 0
            ? `'${categoryToDelete?.name}' still has ${deleteCount} product${deleteCount === 1 ? '' : 's'}. Move them to another category first; the delete will be refused while products are linked.`
            : `Delete '${categoryToDelete?.name}'? This can't be undone.`
        }
        confirmLabel="Delete"
        variant="danger"
        isLoading={deleteLoading}
      />
    </div>
  );
}
