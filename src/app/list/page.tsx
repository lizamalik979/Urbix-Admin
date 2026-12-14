'use client';

import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "../../context/AdminAuthContext";
import ProductDashboardModal from "../../components/ProductDashboardModal";
import { ConfirmDialog, PageHeader } from "../../components/ui";
import {
  BarChart3,
  Pencil,
  Trash2,
  Package,
  Star,
  Search,
  ChevronUp,
  ChevronDown,
  X,
  Boxes,
  TriangleAlert,
  PackageX,
  BadgePercent,
  LayoutGrid,
  List as ListIcon,
} from "lucide-react";
import type { ApiError, ApiPagination } from "../../types";
import type {
  Category,
  Product,
  ProductImage,
} from "../../types/product";

type StockFilter = "all" | "in-stock" | "low-stock" | "out-of-stock";
type BestsellerFilter = "all" | "bestseller" | "regular";
type SaleFilter = "all" | "on-sale";
type SortOption =
  | "date-desc"
  | "date-asc"
  | "price-asc"
  | "price-desc"
  | "name-asc"
  | "name-desc"
  | "stock-desc"
  | "stock-asc"
  | "discount-desc";
type SortColumn = "name" | "price" | "stock";
type QuickView = "all" | "low" | "out" | "sale" | "bestseller";
type LayoutMode = "grid" | "list";

const LAYOUT_STORAGE_KEY = "products:layout";

interface QuickViewConfig {
  key: QuickView;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Pulse an attention dot when this view has items (stock problems). */
  alert?: boolean;
  /** Icon chip colours — always visible so each tab has its own identity. */
  chip: string;
  /** Tile colours when the view is selected. */
  active: string;
  /** Count colour when the view has items. */
  count: string;
}

interface ProductListResponse {
  success: boolean;
  message?: string;
  /** Either the product array itself or a wrapper object, depending on the backend version. */
  data?: Product[] | { products?: Product[] };
  pagination?: ApiPagination;
}

interface CategoryListResponse {
  success: boolean;
  data?: Category[];
}

interface MutationResponse {
  success: boolean;
  message?: string;
}

interface ProductToDelete {
  id: string;
  name: string;
}

interface ProductThumbProps {
  src?: string;
  alt?: string;
}

interface SortHeaderProps {
  col: SortColumn;
  asc: SortOption;
  desc: SortOption;
  label: string;
  align?: "left" | "right";
}

function getImageSrc(img: ProductImage): string;
function getImageSrc(img: ProductImage | undefined): string | undefined;
function getImageSrc(img: ProductImage | undefined) {
  return typeof img === "object" && img?.src ? img.src : img;
}

const LOW_STOCK = 10;
const stockOf = (item: Product): number => (item.stock !== undefined ? Number(item.stock) : 50);
const salePrice = (item: Product): number => (item.discount > 0 ? Math.round(item.price * (1 - item.discount / 100)) : item.price);

function ProductThumb({ src, alt }: ProductThumbProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="w-10 h-10 rounded-lg bg-canvas-muted border border-hairline shrink-0 overflow-hidden flex items-center justify-center">
      {src && !failed ? (
        <img src={src} alt={alt} className="w-full h-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <Package className="w-4 h-4 text-ink-faint" />
      )}
    </div>
  );
}

function ProductCardImage({ src, alt, dimmed }: ProductThumbProps & { dimmed?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <Package className="w-10 h-10 text-ink-faint stroke-[1.25]" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`w-full h-full object-contain p-5 transition-transform duration-300 group-hover:scale-105 ${
        dimmed ? "grayscale opacity-60" : ""
      }`}
    />
  );
}

export default function List() {
  const { token, backendUrl, currency } = useAdminAuth();
  const router = useRouter();
  const [list, setList] = useState<Product[]>([]);
  // Total catalogue size reported by the API (the unpaginated list is capped server-side)
  const [catalogTotal, setCatalogTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Advanced Filtering & Sorting States
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all"); // 'all', 'in-stock', 'low-stock', 'out-of-stock'
  const [bestsellerFilter, setBestsellerFilter] = useState<BestsellerFilter>("all"); // 'all', 'bestseller', 'regular'
  const [saleFilter, setSaleFilter] = useState<SaleFilter>("all"); // 'all' or 'on-sale'
  const [sortBy, setSortBy] = useState<SortOption>("date-desc"); // 'date-desc', 'date-asc', 'price-asc', 'price-desc', 'name-asc', 'name-desc', 'stock-desc', 'stock-asc', 'discount-desc'

  // Product Dashboard / Insights Modal State
  const [insightsModalOpen, setInsightsModalOpen] = useState(false);
  const [insightsProduct, setInsightsProduct] = useState<Product | null>(null);

  // Delete Confirm Dialog State
  const [productToDelete, setProductToDelete] = useState<ProductToDelete | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // "/" focuses the search box
  const searchRef = useRef<HTMLInputElement>(null);

  // Card grid by default; remember the admin's choice between visits.
  const [layout, setLayout] = useState<LayoutMode>("grid");
  useEffect(() => {
    const saved = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (saved === "grid" || saved === "list") setLayout(saved);
  }, []);
  const changeLayout = (mode: LayoutMode) => {
    setLayout(mode);
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, mode);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(tag as string)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Categories (for the category filter)
  const [availableCategories, setAvailableCategories] = useState<Category[]>([]);

  // Fetch categories from backend API dynamically
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const res = await axios.get<CategoryListResponse>(backendUrl + "/api/v1/category");
        if (res.data.success && Array.isArray(res.data.data)) {
          setAvailableCategories(res.data.data);
        }
      } catch (err) {
        const error = err as ApiError;
        console.warn("Failed to load categories:", error.message);
      }
    };
    loadCategories();
  }, [backendUrl]);

  const fetchList = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get<ProductListResponse>(backendUrl + "/api/v1/product/list", {
        headers: token ? { token } : {}
      });
      if (res.data.success) {
        const items = Array.isArray(res.data.data) ? res.data.data : res.data.data?.products || [];
        setList(items);
        setCatalogTotal(res.data.pagination?.total ?? items.length);
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to load products",
      );
    } finally {
      setLoading(false);
    }
  }, [backendUrl]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // Deep link from the categories page: /list?category=<name>
  useEffect(() => {
    const category = new URLSearchParams(window.location.search).get("category");
    if (category) setCategoryFilter(category);
  }, []);

  // Deep linking to product dashboard from query parameters (?dashboard=<id> or ?insights=<id>)
  useEffect(() => {
    if (typeof window !== "undefined" && list.length > 0) {
      const params = new URLSearchParams(window.location.search);
      const targetId = params.get("insights") || params.get("dashboard");
      if (targetId) {
        const found = list.find((p) => p._id === targetId);
        if (found) {
          openInsightsModal(found);
        }
      }
    }
  }, [list]);

  // Open Product Insights / Dashboard Modal
  const openInsightsModal = (product: Product) => {
    setInsightsProduct(product);
    setInsightsModalOpen(true);
  };

  // Editing happens on its own page (/list/edit/:id)
  const openEditPage = (product: Product) => {
    setInsightsModalOpen(false);
    // Hand the product over in case it falls outside the (capped) list the edit page loads
    try {
      sessionStorage.setItem(`edit-product:${product._id}`, JSON.stringify(product));
    } catch {
      /* storage full or unavailable: the edit page loads the product itself */
    }
    router.push(`/list/edit/${product._id}`);
  };

  // Delete Product (CRUD: Delete)
  const removeProduct = (id: string, productName: string) => {
    setProductToDelete({ id, name: productName });
  };

  const confirmDeleteProduct = async () => {
    if (!productToDelete) return;
    try {
      setDeleteLoading(true);
      const res = await axios.post<MutationResponse>(
        backendUrl + "/api/v1/product/remove",
        { id: productToDelete.id },
        { headers: { token } },
      );

      if (res.data.success) {
        toast.success(res.data.message || "Product deleted successfully");
        await fetchList();
        setProductToDelete(null);
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to delete product",
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  // Dynamic distinct categories
  const uniqueCategories = React.useMemo(() => {
    const set = new Set<string>();
    availableCategories.forEach((c) => {
      if (c.name) set.add(c.name);
    });
    list.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [availableCategories, list]);

  // Filtered & Sorted Products
  const filteredAndSortedList = React.useMemo(() => {
    const filtered = list.filter((item) => {
      // 1. Text Search
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesName = item.name?.toLowerCase().includes(term);
        const matchesCategory = item.category?.toLowerCase().includes(term);
        if (!matchesName && !matchesCategory) {
          return false;
        }
      }

      // 2. Category Filter
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }

      // 3. Stock Filter
      const currentStock = item.stock !== undefined ? Number(item.stock) : 50;
      if (stockFilter === "in-stock" && currentStock <= 10) return false;
      if (stockFilter === "low-stock" && (currentStock < 1 || currentStock > 10)) return false;
      if (stockFilter === "out-of-stock" && currentStock > 0) return false;

      // 4. Bestseller Filter
      if (bestsellerFilter === "bestseller" && !item.bestseller) return false;
      if (bestsellerFilter === "regular" && item.bestseller) return false;

      // 5. Sale / Discount Filter
      if (saleFilter === "on-sale" && (!item.discount || Number(item.discount) <= 0)) {
        return false;
      }

      return true;
    });

    // Apply Sorting
    return filtered.sort((a, b) => {
      const discountedA = a.discount > 0 ? Math.round(a.price * (1 - a.discount / 100)) : a.price;
      const discountedB = b.discount > 0 ? Math.round(b.price * (1 - b.discount / 100)) : b.price;
      const stockA = a.stock !== undefined ? Number(a.stock) : 50;
      const stockB = b.stock !== undefined ? Number(b.stock) : 50;

      if (sortBy === "date-desc") {
        return (b.date || 0) - (a.date || 0);
      } else if (sortBy === "date-asc") {
        return (a.date || 0) - (b.date || 0);
      } else if (sortBy === "price-asc") {
        return discountedA - discountedB;
      } else if (sortBy === "price-desc") {
        return discountedB - discountedA;
      } else if (sortBy === "name-asc") {
        return (a.name || "").localeCompare(b.name || "");
      } else if (sortBy === "name-desc") {
        return (b.name || "").localeCompare(a.name || "");
      } else if (sortBy === "stock-desc") {
        return stockB - stockA;
      } else if (sortBy === "stock-asc") {
        return stockA - stockB;
      } else if (sortBy === "discount-desc") {
        return (b.discount || 0) - (a.discount || 0);
      }
      return 0;
    });
  }, [list, searchTerm, categoryFilter, stockFilter, bestsellerFilter, saleFilter, sortBy]);

  // Clickable Header Sorting Helper
  const handleSortClick = (col: SortColumn) => {
    if (col === "name") {
      setSortBy(prev => prev === "name-asc" ? "name-desc" : "name-asc");
    } else if (col === "price") {
      setSortBy(prev => prev === "price-asc" ? "price-desc" : "price-asc");
    } else if (col === "stock") {
      setSortBy(prev => prev === "stock-desc" ? "stock-asc" : "stock-desc");
    }
  };

  const resetAllFilters = () => {
    setSearchTerm("");
    setCategoryFilter("all");
    setStockFilter("all");
    setBestsellerFilter("all");
    setSaleFilter("all");
    setSortBy("date-desc");
  };

  const isFiltered =
    searchTerm.trim() !== "" ||
    categoryFilter !== "all" ||
    stockFilter !== "all" ||
    bestsellerFilter !== "all" ||
    saleFilter !== "all" ||
    sortBy !== "date-desc";

  // Quick views map onto the stock / sale / bestseller filters
  const viewCounts = useMemo<Record<QuickView, number>>(() => ({
    all: list.length,
    low: list.filter((p) => stockOf(p) >= 1 && stockOf(p) <= LOW_STOCK).length,
    out: list.filter((p) => stockOf(p) <= 0).length,
    sale: list.filter((p) => Number(p.discount) > 0).length,
    bestseller: list.filter((p) => p.bestseller).length,
  }), [list]);

  const activeView: QuickView | null =
    stockFilter === "low-stock" ? "low"
      : stockFilter === "out-of-stock" ? "out"
        : saleFilter === "on-sale" ? "sale"
          : bestsellerFilter === "bestseller" ? "bestseller"
            : stockFilter === "all" && saleFilter === "all" && bestsellerFilter === "all" ? "all" : null;

  const applyView = (view: QuickView) => {
    setStockFilter(view === "low" ? "low-stock" : view === "out" ? "out-of-stock" : "all");
    setSaleFilter(view === "sale" ? "on-sale" : "all");
    setBestsellerFilter(view === "bestseller" ? "bestseller" : "all");
  };

  const views: QuickViewConfig[] = [
    {
      key: "all",
      label: "All products",
      hint: "Entire catalog",
      icon: Boxes,
      chip: "bg-tertiary text-tertiary-foreground dark:bg-neutral-50 dark:text-neutral-950",
      active: "border-ink ring-ink/10 bg-surface",
      count: "text-ink",
    },
    {
      key: "low",
      label: "Low stock",
      hint: `${LOW_STOCK} or fewer left`,
      icon: TriangleAlert,
      alert: true,
      chip: "bg-[rgb(196_106_37/0.14)] text-status-warning dark:bg-status-warning-deep dark:text-status-warning-soft",
      active: "border-primary-500 ring-primary-500/15 bg-status-warning-bg dark:bg-status-warning-deep/60",
      count: "text-status-warning dark:text-status-warning-soft",
    },
    {
      key: "out",
      label: "Out of stock",
      hint: "Needs restocking",
      icon: PackageX,
      alert: true,
      chip: "bg-status-danger-bg text-status-danger dark:bg-status-danger-deep dark:text-status-danger-soft",
      active: "border-status-danger ring-status-danger/15 bg-status-danger-bg dark:bg-status-danger-deep/60",
      count: "text-status-danger dark:text-status-danger-soft",
    },
    {
      key: "sale",
      label: "On sale",
      hint: "Discount applied",
      icon: BadgePercent,
      chip: "bg-status-success-bg text-status-success dark:bg-status-success-deep dark:text-status-success-soft",
      active: "border-status-success ring-status-success/15 bg-status-success-bg dark:bg-status-success-deep/60",
      count: "text-status-success dark:text-status-success-soft",
    },
    {
      key: "bestseller",
      label: "Bestsellers",
      hint: "Featured picks",
      icon: Star,
      chip: "bg-sand text-primary dark:bg-primary/20 dark:text-primary-300",
      active: "border-primary ring-primary/15 bg-primary-50 dark:bg-primary/15",
      count: "text-primary dark:text-primary-300",
    },
  ];

  const selectClass =
    "form-input form-input-sm flex-1 min-w-0 sm:flex-none sm:w-auto font-medium text-ink-secondary cursor-pointer";

  const SortHeader = ({ col, asc, desc, label, align = "left" }: SortHeaderProps) => {
    const active = sortBy === asc || sortBy === desc;
    return (
      <button
        type="button"
        onClick={() => handleSortClick(col)}
        className={`inline-flex items-center gap-1 uppercase cursor-pointer hover:text-ink transition ${
          active ? "text-ink" : ""
        } ${align === "right" ? "flex-row-reverse" : ""}`}
      >
        {label}
        {active && (sortBy === asc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
      </button>
    );
  };

  const colCount = 4;

  const emptyState = (
    <div className="py-16 text-center">
      <Package className="w-8 h-8 text-ink-faint mx-auto mb-3 stroke-[1.25]" />
      <p className="text-h4">
        {list.length ? "No products match these filters" : "No products yet"}
      </p>
      <p className="text-xs text-ink-muted mt-1">
        {list.length ? "Try a different search or clear the filters." : "Add your first product to get started."}
      </p>
      {isFiltered ? (
        <button
          type="button"
          onClick={resetAllFilters}
          className="btn btn-sm btn-secondary mt-4"
        >
          Clear filters
        </button>
      ) : !list.length && (
        <Link href="/add" className="btn btn-sm btn-primary mt-4">
          Add product
        </Link>
      )}
    </div>
  );

  return (
    <div className="pb-16 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Products"
        subtitle="Every product in the catalog — price, stock and performance at a glance."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Products" },
        ]}
        actions={
          <>
            <Link
              href="/reviews"
              className="btn btn-md btn-secondary"
            >
              Reviews
            </Link>
            <Link
              href="/add"
              className="btn btn-md btn-primary"
            >
              + Add product
            </Link>
          </>
        }
      />

      {/* Quick views */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {views.map((v) => {
          const active = activeView === v.key;
          const count = viewCounts[v.key];
          const Icon = v.icon;
          return (
            <button
              key={v.key}
              type="button"
              onClick={() => applyView(v.key)}
              aria-pressed={active}
              className={`group relative flex items-center gap-3 rounded-2xl border px-3.5 sm:px-4 py-3.5 text-left last:col-span-2 sm:last:col-span-1 cursor-pointer transition-all duration-200 ${
                active
                  ? `${v.active} ring-4 shadow-luxury-sm`
                  : "border-border bg-surface hover:border-border-subtle hover:shadow-luxury-md hover:-translate-y-0.5"
              }`}
            >
              <span className={`relative hidden sm:flex items-center justify-center w-10 h-10 rounded-xl shrink-0 ${v.chip}`}>
                <Icon className="w-[18px] h-[18px]" />
                {v.alert && count > 0 && !active && (
                  <span className="absolute -top-0.5 -right-0.5 flex w-2.5 h-2.5">
                    <span className="absolute inline-flex w-full h-full rounded-full bg-current opacity-60 animate-ping" />
                    <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-current ring-2 ring-surface" />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-semibold leading-snug sm:whitespace-nowrap sm:truncate ${active ? "text-ink" : "text-ink-secondary group-hover:text-ink"}`}>
                  {v.label}
                </span>
                <span className="block text-[11px] text-ink-muted whitespace-nowrap truncate">{v.hint}</span>
              </span>
              <span
                className={`font-heading text-2xl font-semibold tabular-nums leading-none ${
                  count > 0 ? v.count : "text-ink-faint"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        <div className="relative w-full lg:max-w-xs">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            placeholder="Search products"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setSearchTerm("")}
            className="form-input form-input-sm pl-10 pr-10"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border border-border bg-surface text-[10px] text-ink-faint font-body">
            /
          </kbd>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={selectClass}
          >
            <option value="all">All categories</option>
            {uniqueCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortOption)} className={selectClass}>
            <option value="date-desc">Newest first</option>
            <option value="date-asc">Oldest first</option>
            <option value="name-asc">Name A → Z</option>
            <option value="name-desc">Name Z → A</option>
            <option value="price-asc">Price low → high</option>
            <option value="price-desc">Price high → low</option>
            <option value="stock-asc">Stock low → high</option>
            <option value="stock-desc">Stock high → low</option>
            <option value="discount-desc">Biggest discount</option>
          </select>

          {isFiltered && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="btn btn-sm btn-ghost h-10 text-ink-muted"
            >
              <X className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        <div className="lg:ml-auto flex items-center justify-between lg:justify-end gap-3">
          <span className="text-xs text-ink-muted">
            <span className="font-heading font-semibold text-ink tabular-nums">{filteredAndSortedList.length}</span>
            {filteredAndSortedList.length !== list.length && <> of {list.length}</>}{" "}
            {filteredAndSortedList.length === 1 ? "product" : "products"}
          </span>
          <div className="segmented shrink-0" role="group" aria-label="Layout">
            {([
              { mode: "grid", label: "Grid view", Icon: LayoutGrid },
              { mode: "list", label: "List view", Icon: ListIcon },
            ] as const).map(({ mode, label, Icon }) => (
              <button
                key={mode}
                type="button"
                onClick={() => changeLayout(mode)}
                aria-pressed={layout === mode}
                title={label}
                aria-label={label}
                className={`segmented-item px-2.5 py-1.5 ${
                  layout === mode ? "segmented-item-active" : "text-ink-muted hover:text-ink"
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {catalogTotal !== null && catalogTotal > list.length && (
        <div className="card-muted px-5 py-3 text-xs text-ink-muted">
          Showing the newest <strong className="text-ink">{list.length}</strong> of{" "}
          <strong className="text-ink">{catalogTotal}</strong> products. Filters on this page apply to the loaded
          products only.
        </div>
      )}

      {/* Product cards */}
      {layout === "grid" && (
        loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="card overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-canvas-muted" />
                <div className="p-4 space-y-2.5">
                  <div className="h-2.5 w-20 rounded-full bg-canvas-muted" />
                  <div className="h-3.5 w-4/5 rounded-full bg-canvas-muted" />
                  <div className="flex justify-between pt-2">
                    <div className="h-4 w-14 rounded-full bg-canvas-muted" />
                    <div className="h-5 w-16 rounded-full bg-canvas-muted" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredAndSortedList.length === 0 ? (
          <div className="card">{emptyState}</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {filteredAndSortedList.map((item, idx) => {
              const rawImg = Array.isArray(item.image) ? item.image[0] : item.image;
              const stock = stockOf(item);
              const isOut = stock <= 0;
              const isLow = !isOut && stock <= LOW_STOCK;

              return (
                <article
                  key={item._id || idx}
                  className={`group card card-hover overflow-hidden flex flex-col hover:-translate-y-0.5 ${
                    isOut ? "border-status-danger-border" : isLow ? "border-status-warning-border" : ""
                  }`}
                >
                  {/* Image */}
                  <div className="relative aspect-[4/3] bg-gradient-to-b from-canvas-subtle to-canvas-muted overflow-hidden">
                    <button
                      type="button"
                      onClick={() => openInsightsModal(item)}
                      className="absolute inset-0 cursor-pointer"
                      aria-label={`View insights for ${item.name}`}
                    >
                      <ProductCardImage src={getImageSrc(rawImg)} alt={item.name} dimmed={isOut} />
                    </button>

                    <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 pointer-events-none">
                      {item.bestseller && (
                        <span className="badge badge-tertiary px-2.5 py-0.5 text-[11px] shadow-luxury-sm">
                          <Star className="w-3 h-3 fill-current" />
                          Bestseller
                        </span>
                      )}
                      {item.discount > 0 && (
                        <span className="badge bg-status-success text-white px-2.5 py-0.5 text-[11px] shadow-luxury-sm tabular-nums">
                          −{item.discount}%
                        </span>
                      )}
                    </div>

                    {isOut && (
                      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 badge badge-danger shadow-luxury-sm pointer-events-none">
                        Out of stock
                      </span>
                    )}
                  </div>

                  {/* Details */}
                  <div className="flex flex-col flex-1 gap-1 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted truncate">
                      {item.category}
                    </p>
                    <button
                      type="button"
                      onClick={() => openInsightsModal(item)}
                      className="text-sm font-semibold text-ink leading-snug line-clamp-2 text-left cursor-pointer hover:text-primary transition-colors"
                      title={item.name}
                    >
                      {item.name}
                    </button>

                    <div className="mt-auto pt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1.5">
                      <div className="min-w-0">
                        <div className="font-heading text-lg font-semibold text-ink tabular-nums leading-tight">
                          {item.variants?.length ? <span className="text-xs font-medium text-ink-muted mr-1">From</span> : null}
                          {currency}{salePrice(item)}
                        </div>
                        {item.discount > 0 && (
                          <div className="font-heading text-[11px] text-ink-faint line-through tabular-nums">
                            {currency}{item.price}
                          </div>
                        )}
                      </div>
                      <span
                        className={`badge px-2.5 py-0.5 ${
                          isOut ? "badge-danger" : isLow ? "badge-warning" : "badge-success"
                        }`}
                        title={`${Math.max(stock, 0)} in stock`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isOut ? "bg-status-danger" : isLow ? "bg-status-warning" : "bg-status-success"
                          }`}
                        />
                        <span className="tabular-nums">
                          {isOut ? "0 left" : isLow ? `${stock} left` : `${stock} in stock`}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 border-t border-border px-2 py-1.5 bg-canvas/40">
                    <button
                      type="button"
                      onClick={() => openInsightsModal(item)}
                      className="btn btn-ghost btn-sm flex-1 min-w-0 px-2 sm:px-4 justify-center text-ink-secondary"
                    >
                      <BarChart3 className="w-4 h-4" />
                      <span className="hidden sm:inline">Insights</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditPage(item)}
                      className="btn btn-ghost btn-icon p-2 text-ink-muted"
                      title="Edit"
                      aria-label={`Edit ${item.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeProduct(item._id, item.name)}
                      className="btn btn-ghost btn-icon p-2 text-ink-muted hover:text-status-danger hover:bg-status-danger-bg"
                      title="Delete"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* Product table */}
      {layout === "list" && (
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-base table-stack md:whitespace-nowrap">
            <thead className="table-head">
              <tr className="select-none">
                <th className="py-3 px-5">
                  <SortHeader col="name" asc="name-asc" desc="name-desc" label="Product" />
                </th>
                <th className="py-3 px-4 text-right">
                  <SortHeader col="price" asc="price-asc" desc="price-desc" label="Price" align="right" />
                </th>
                <th className="py-3 px-4">
                  <SortHeader col="stock" asc="stock-asc" desc="stock-desc" label="Stock" />
                </th>
                <th className="py-3 px-5 w-px" aria-label="Actions" />
              </tr>
            </thead>

            <tbody>
              {loading ? (
                [...Array(6)].map((_, i) => (
                  <tr key={i} className="border-b border-border last:border-0 animate-pulse">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-canvas-muted" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-48 rounded-full bg-canvas-muted" />
                          <div className="h-3 w-28 rounded-full bg-canvas-muted" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4"><div className="h-3.5 w-12 rounded-full bg-canvas-muted ml-auto" /></td>
                    <td className="px-4"><div className="h-3 w-20 rounded-full bg-canvas-muted" /></td>
                    <td className="px-5" />
                  </tr>
                ))
              ) : filteredAndSortedList.length === 0 ? (
                <tr>
                  <td colSpan={colCount}>{emptyState}</td>
                </tr>
              ) : (
                filteredAndSortedList.map((item, idx) => {
                  const rawImg = Array.isArray(item.image) ? item.image[0] : item.image;
                  const stock = stockOf(item);

                  return (
                    <tr key={item._id || idx} className="table-row group">
                      {/* Product */}
                      <td data-stack="title" className="py-3 px-5 md:max-w-0 md:w-full">
                        <div className="flex items-center gap-3 min-w-0">
                          <ProductThumb src={getImageSrc(rawImg)} alt={item.name} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => openInsightsModal(item)}
                                className="text-sm font-semibold text-ink truncate hover:text-primary hover:underline underline-offset-2 cursor-pointer text-left"
                                title={item.name}
                              >
                                {item.name}
                              </button>
                              {item.bestseller && (
                                <Star className="w-3.5 h-3.5 shrink-0 fill-accent text-accent" aria-label="Bestseller" />
                              )}
                            </div>
                            <p className="text-xs text-ink-muted truncate">
                              {item.category}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Price */}
                      <td data-label="Price" className="px-4 md:text-right whitespace-nowrap">
                        <div className="font-heading text-[15px] font-semibold text-ink tabular-nums">
                          {item.variants?.length ? <span className="text-xs font-medium text-ink-muted mr-1">From</span> : null}
                          {currency}{salePrice(item)}
                        </div>
                        {item.discount > 0 && (
                          <div className="font-heading text-[11px] tabular-nums">
                            <span className="text-ink-faint line-through">{currency}{item.price}</span>
                            <span className="ml-1.5 text-status-success font-semibold">−{item.discount}%</span>
                          </div>
                        )}
                      </td>

                      {/* Stock */}
                      <td data-label="Stock" className="px-4 whitespace-nowrap">
                        <span
                          className={`badge ${
                            stock <= 0 ? "badge-danger" : stock <= LOW_STOCK ? "badge-warning" : "badge-neutral"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              stock <= 0 ? "bg-status-danger" : stock <= LOW_STOCK ? "bg-status-warning" : "bg-status-success"
                            }`}
                          />
                          <span
                            className="tabular-nums"
                          >
                            {stock <= 0 ? "Out of stock" : stock <= LOW_STOCK ? `${stock} left` : stock}
                          </span>
                        </span>
                      </td>

                      {/* Actions */}
                      <td data-stack="actions" className="px-5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-0.5 md:pointer-fine:opacity-0 md:pointer-fine:group-hover:opacity-100 md:pointer-fine:focus-within:opacity-100 transition">
                          <button
                            type="button"
                            onClick={() => openInsightsModal(item)}
                            className="btn btn-ghost btn-icon p-2 text-ink-muted"
                            title="Insights"
                            aria-label="Insights"
                          >
                            <BarChart3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditPage(item)}
                            className="btn btn-ghost btn-icon p-2 text-ink-muted"
                            title="Edit"
                            aria-label="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeProduct(item._id, item.name)}
                            className="btn btn-ghost btn-icon p-2 text-ink-muted hover:text-status-danger hover:bg-status-danger-bg"
                            title="Delete"
                            aria-label="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* PRODUCT DASHBOARD & INSIGHTS MODAL */}
      <ProductDashboardModal
        isOpen={insightsModalOpen}
        onClose={() => setInsightsModalOpen(false)}
        product={insightsProduct}
        token={token}
        backendUrl={backendUrl}
        currency={currency}
        onEditProduct={openEditPage}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(productToDelete)}
        onClose={() => setProductToDelete(null)}
        onConfirm={confirmDeleteProduct}
        title="Delete Product"
        description={`Are you sure you want to permanently delete "${productToDelete?.name || 'this product'}" from the catalog inventory? This action cannot be reversed.`}
        confirmLabel="Delete Product"
        variant="danger"
        isLoading={deleteLoading}
      />
    </div>
  );
}
