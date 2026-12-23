'use client';

import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "../../context/AdminAuthContext";
import ProductExportButton from "../../components/products/ProductExportButton";
import { ConfirmDialog, PageHeader, Pagination } from "../../components/ui";
import { formatDate, formatRelative } from "../../lib/format";
import { useDebouncedCallback } from "../../hooks/useDebouncedCallback";
import {
  MAX_SEARCH_LENGTH,
  PRODUCT_SEARCH_EVENT,
  SEARCH_DEBOUNCE_MS,
  highlightName,
  highlightSku,
  matchedSku,
  searchQueryFor,
  type TextPart,
} from "../../lib/productSearch";
import {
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
  TrendingUp,
  Loader2,
} from "lucide-react";
import type { ApiError, ApiPagination } from "../../types";
import type {
  Category,
  Product,
  ProductImage,
  ProductPageResponse,
  ProductStatsResponse,
} from "../../types/product";

type StockFilter = "all" | "in-stock" | "low-stock" | "out-of-stock";
type BestsellerFilter = "all" | "bestseller" | "regular";
type SaleFilter = "all" | "on-sale";
type SortOption =
  | "relevance"
  | "date-desc"
  | "date-asc"
  | "price-asc"
  | "price-desc"
  | "name-asc"
  | "name-desc"
  | "stock-desc"
  | "stock-asc"
  | "discount-desc";
type SortColumn = "name" | "price" | "stock" | "date";
type QuickView = "all" | "low" | "out" | "sale" | "bestseller";

/** Products per page, the same as the orders table. */
const PAGE_SIZE = 25;

/** How long, and how many, list pages are kept to show again without a request. */
const PAGE_CACHE_MS = 30_000;
const PAGE_CACHE_SIZE = 20;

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

/** Same threshold as the categories page; the API's minStock / maxStock use it too. */
const LOW_STOCK = 10;
const stockOf = (item: Product): number => (item.stock !== undefined ? Number(item.stock) : 50);
const salePrice = (item: Product): number => (item.discount > 0 ? Math.round(item.price * (1 - item.discount / 100)) : item.price);

/** The backend's default per-variant low-stock threshold. */
const VARIANT_LOW_STOCK = 5;

interface VariantSummary {
  /** Variants (or legacy sizes) the product is sold in. */
  options: string[];
  /** Variants saved as draft or hidden, so not on sale. */
  notOnSale: number;
  /** Active variants with no stock / at or below their own low-stock threshold. */
  out: number;
  low: number;
  /** The SKU to show: the one the search matched, else the first. */
  sku: string;
  /** How many other SKUs the product has (shown as "+N"). */
  moreSkus: number;
}

function summarizeVariants(item: Product, query = ""): VariantSummary {
  const variants = item.variants ?? [];
  if (!variants.length) {
    return { options: item.sizes ?? [], notOnSale: 0, out: 0, low: 0, sku: "", moreSkus: 0 };
  }
  const active = variants.filter((v) => (v.status ?? "active") === "active");
  const skus = variants.map((v) => v.sku?.trim()).filter((s): s is string => Boolean(s));
  return {
    options: active.map((v) => v.title?.trim() || v.label),
    notOnSale: variants.length - active.length,
    out: active.filter((v) => v.stock <= 0).length,
    low: active.filter((v) => v.stock > 0 && v.stock <= (v.lowStockThreshold ?? VARIANT_LOW_STOCK)).length,
    sku: (query && matchedSku(skus, query)) || skus[0] || "",
    moreSkus: Math.max(0, skus.length - 1),
  };
}

/** Text with the parts a search matched marked. */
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

function ProductThumb({ src, alt }: ProductThumbProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="w-10 h-10 rounded-lg bg-canvas-muted border border-hairline shrink-0 overflow-hidden flex items-center justify-center">
      {src && !failed ? (
        <img src={src} alt={alt} loading="lazy" decoding="async" className="w-full h-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <Package className="w-4 h-4 text-ink-faint" />
      )}
    </div>
  );
}

/** The API's sort key for each sort the page offers. Every one ends with _id on the server, so pages never overlap. */
const API_SORT: Record<SortOption, string> = {
  // Best match first: only offered while searching (with no search the server sorts it as newest)
  relevance: "relevance",
  "date-desc": "newest",
  "date-asc": "oldest",
  "price-asc": "low-high",
  "price-desc": "high-low",
  "name-asc": "name-asc",
  "name-desc": "name-desc",
  "stock-asc": "stock-asc",
  "stock-desc": "stock-desc",
  "discount-desc": "discount-desc",
};

/** Stock views as the API's minStock / maxStock range. */
const STOCK_RANGE: Record<StockFilter, { minStock?: number; maxStock?: number }> = {
  all: {},
  "in-stock": { minStock: LOW_STOCK + 1 },
  "low-stock": { minStock: 1, maxStock: LOW_STOCK },
  "out-of-stock": { maxStock: 0 },
};

type ViewCounts = Record<QuickView, number>;

export default function List() {
  const { token, backendUrl, currency } = useAdminAuth();
  const router = useRouter();
  // One page of products, searched, filtered and sorted by the API
  const [list, setList] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<ApiPagination | null>(null);
  const [loading, setLoading] = useState(true);
  // Catalogue-wide counts for the quick views (GET /product/stats)
  const [viewCounts, setViewCounts] = useState<ViewCounts | null>(null);
  const [categoryNames, setCategoryNames] = useState<string[]>([]);
  const [page, setPage] = useState(1);

  // What is typed, and the query the list was last searched for (cleaned, after typing pauses)
  const [searchTerm, setSearchTerm] = useState("");
  const [search, setSearchRaw] = useState("");

  // Advanced Filtering & Sorting States
  const [categoryFilter, setCategoryFilterRaw] = useState("all");
  const [stockFilter, setStockFilterRaw] = useState<StockFilter>("all");
  const [bestsellerFilter, setBestsellerFilterRaw] = useState<BestsellerFilter>("all");
  const [saleFilter, setSaleFilterRaw] = useState<SaleFilter>("all");
  const [sortBy, setSortByRaw] = useState<SortOption>("date-desc");

  // A new search, filter or sort starts again from the first page. Both updates land in the same render, so the
  // list is requested once (an effect resetting the page afterwards would first fetch the old page number).
  const firstPage = <T,>(set: React.Dispatch<React.SetStateAction<T>>) =>
    (value: React.SetStateAction<T>) => {
      set(value);
      setPage(1);
    };
  const setCategoryFilter = firstPage(setCategoryFilterRaw);
  const setStockFilter = firstPage(setStockFilterRaw);
  const setBestsellerFilter = firstPage(setBestsellerFilterRaw);
  const setSaleFilter = firstPage(setSaleFilterRaw);
  const setSortBy = firstPage(setSortByRaw);

  // Searching switches the default sort (newest) to best match, and clearing the search switches it back
  const applySearch = (next: string) => {
    if (next === search) return;
    setSearchRaw(next);
    setPage(1);
    if (next && !search) setSortByRaw((s) => (s === "date-desc" ? "relevance" : s));
    if (!next) setSortByRaw((s) => (s === "relevance" ? "date-desc" : s));
  };
  const applySearchSoon = useDebouncedCallback(applySearch, SEARCH_DEBOUNCE_MS);

  const onSearchChange = (value: string) => {
    setSearchTerm(value);
    const next = searchQueryFor(value);
    // Typing back to what is already searched (or adding a trailing space) needs no request
    if (next === search) applySearchSoon.cancel();
    else applySearchSoon(next);
  };

  // Enter searches without waiting; Escape clears at once
  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      applySearchSoon.cancel();
      applySearch(searchQueryFor(searchTerm));
    } else if (e.key === "Escape" && searchTerm) {
      e.preventDefault();
      clearSearch();
    }
  };

  const clearSearch = () => {
    applySearchSoon.cancel();
    setSearchTerm("");
    applySearch("");
    searchRef.current?.focus();
  };

  // Delete Confirm Dialog State
  const [productToDelete, setProductToDelete] = useState<ProductToDelete | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const resultsRef = useRef<HTMLDivElement>(null);

  // "/" focuses the search box
  const searchRef = useRef<HTMLInputElement>(null);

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

  // Categories for the filter: every category, plus names products use that no category has
  const loadStats = useCallback(async () => {
    try {
      const [statsRes, categoryRes] = await Promise.all([
        axios.get<ProductStatsResponse>(`${backendUrl}/api/v1/product/stats`, {
          headers: { token },
          params: { lowStock: LOW_STOCK },
        }),
        axios.get<CategoryListResponse>(`${backendUrl}/api/v1/category`).catch(() => null),
      ]);
      const stats = statsRes.data.data;
      if (stats) {
        const t = stats.totals;
        setViewCounts({ all: t.all, low: t.lowStock, out: t.outOfStock, sale: t.onSale, bestseller: t.bestseller });
      }
      const names = new Set<string>();
      categoryRes?.data.data?.forEach((c) => c.name && names.add(c.name));
      stats?.byCategory.forEach((c) => c.category && names.add(c.category));
      setCategoryNames(Array.from(names).sort());
    } catch (err) {
      const error = err as ApiError;
      console.warn("Failed to load product counts:", error.message);
    }
  }, [backendUrl, token]);

  useEffect(() => {
    if (token) loadStats();
  }, [loadStats, token]);

  // Newer requests win: typing or clicking quickly can't leave an older page on screen, and the request it
  // replaces is cancelled so the server can stop working on it
  const requestRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  // Pages seen in the last 30 s, so going back to a search (backspacing, undoing a filter) shows it at once.
  // Cleared after a delete; edits happen on another page, which remounts this one with an empty cache.
  const pageCache = useRef(new Map<string, { at: number; data: Product[]; pagination: ApiPagination | null }>());

  // The URL's ?q= and ?category= are read before the first request, so a deep link loads once
  const [urlRead, setUrlRead] = useState(false);

  const fetchList = useCallback(async ({ fresh = false } = {}) => {
    const requestId = ++requestRef.current;
    abortRef.current?.abort();
    const params: Record<string, string | number | boolean> = {
      page,
      limit: PAGE_SIZE,
      sort: API_SORT[sortBy],
      ...STOCK_RANGE[stockFilter],
    };
    if (search) {
      params.search = search;
      params.searchMode = "catalog";
    }
    if (categoryFilter !== "all") params.category = categoryFilter;
    if (bestsellerFilter !== "all") params.bestseller = bestsellerFilter === "bestseller";
    if (saleFilter === "on-sale") params.minDiscount = 1;

    const key = JSON.stringify(params);
    const cache = pageCache.current;
    if (fresh) cache.clear();
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < PAGE_CACHE_MS) {
      setList(hit.data);
      setPagination(hit.pagination);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      setLoading(true);
      const res = await axios.get<ProductPageResponse>(backendUrl + "/api/v1/product/list", {
        headers: token ? { token } : {},
        params,
        signal: controller.signal,
      });
      if (requestId !== requestRef.current) return;
      if (res.data.success) {
        const data = res.data.data || [];
        const nextPagination = res.data.pagination ?? null;
        setList(data);
        setPagination(nextPagination);
        cache.delete(key);
        cache.set(key, { at: Date.now(), data, pagination: nextPagination });
        // Oldest first in a Map: keep the newest PAGE_CACHE_SIZE
        while (cache.size > PAGE_CACHE_SIZE) cache.delete(cache.keys().next().value as string);
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      if (requestId !== requestRef.current || axios.isCancel(err)) return;
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to load products",
      );
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [backendUrl, token, page, sortBy, stockFilter, search, categoryFilter, bestsellerFilter, saleFilter]);

  useEffect(() => {
    if (urlRead) fetchList();
  }, [fetchList, urlRead]);

  // Deleting the last product on the last page: fall back to the page before it
  useEffect(() => {
    if (pagination?.totalPages && page > pagination.totalPages) setPage(pagination.totalPages);
  }, [pagination, page]);

  // Deep links: /list?category=<name> from the categories page, /list?q=<search> from a shared or reloaded search
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const category = params.get("category");
    if (category) setCategoryFilterRaw(category);
    const q = (params.get("q") ?? "").slice(0, MAX_SEARCH_LENGTH);
    const query = searchQueryFor(q);
    if (query) {
      setSearchTerm(q);
      setSearchRaw(query);
      setSortByRaw("relevance");
    }
    setUrlRead(true);
  }, []);

  // "View all products matching…" in the quick finder, when this page is already open
  const applySearchRef = useRef(applySearch);
  applySearchRef.current = applySearch;
  useEffect(() => {
    const onSearch = (e: Event) => {
      const typed = String((e as CustomEvent<{ query?: string }>).detail?.query ?? "").slice(0, MAX_SEARCH_LENGTH);
      applySearchSoon.cancel();
      setSearchTerm(typed);
      applySearchRef.current(searchQueryFor(typed));
    };
    window.addEventListener(PRODUCT_SEARCH_EVENT, onSearch);
    return () => window.removeEventListener(PRODUCT_SEARCH_EVENT, onSearch);
  }, [applySearchSoon]);

  // The search lives in the URL (?q=), so it survives a reload and the back button returns to it
  useEffect(() => {
    if (!urlRead) return;
    const url = new URL(window.location.href);
    if ((url.searchParams.get("q") ?? "") === search) return;
    if (search) url.searchParams.set("q", search);
    else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  }, [search, urlRead]);

  // A product's only analytics view is its marketing report
  const marketingHref = (id: string) => `/product-dashboard/${encodeURIComponent(id)}/marketing`;

  // Old deep links to the removed insights popup (?dashboard=<id> or ?insights=<id>) open the marketing report
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get("insights") || params.get("dashboard");
    if (targetId) router.replace(marketingHref(targetId));
  }, [router]);

  // Editing happens on its own page (/list/edit/:id), which loads the product by id
  const openEditPage = (product: Product) => {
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
        await Promise.all([fetchList({ fresh: true }), loadStats()]);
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

  // The filter can arrive by deep link before the names load, or name a category that has no products
  const uniqueCategories = useMemo(
    () => (categoryFilter !== "all" && !categoryNames.includes(categoryFilter)
      ? [...categoryNames, categoryFilter].sort()
      : categoryNames),
    [categoryNames, categoryFilter],
  );

  const goToPage = (next: number) => {
    setPage(next);
    // The pager sits below the results: bring the toolbar back into view if it scrolled away
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  // Clickable Header Sorting Helper
  const handleSortClick = (col: SortColumn) => {
    if (col === "name") {
      setSortBy(prev => prev === "name-asc" ? "name-desc" : "name-asc");
    } else if (col === "price") {
      setSortBy(prev => prev === "price-asc" ? "price-desc" : "price-asc");
    } else if (col === "stock") {
      setSortBy(prev => prev === "stock-desc" ? "stock-asc" : "stock-desc");
    } else if (col === "date") {
      setSortBy(prev => prev === "date-desc" ? "date-asc" : "date-desc");
    }
  };

  const resetAllFilters = () => {
    applySearchSoon.cancel();
    setSearchTerm("");
    setSearchRaw("");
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
    sortBy !== (search ? "relevance" : "date-desc");

  const catalogTotal = viewCounts?.all ?? null;
  const matchTotal = pagination?.total ?? list.length;
  const hasProducts = (catalogTotal ?? matchTotal) > 0;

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

  const colCount = 6;

  const emptyState = (
    <div className="py-16 text-center">
      <Package className="w-8 h-8 text-ink-faint mx-auto mb-3 stroke-[1.25]" />
      <p className="text-h4 break-words px-4">
        {!hasProducts ? "No products yet" : search ? `No products match “${search}”` : "No products match these filters"}
      </p>
      <p className="text-xs text-ink-muted mt-1">
        {!hasProducts
          ? "Add your first product to get started."
          : search
            ? "Search finds words at the start of a product name, or any part of a SKU. Check the spelling or try fewer words."
            : "Try a different filter or clear the filters."}
      </p>
      {isFiltered ? (
        <button
          type="button"
          onClick={resetAllFilters}
          className="btn btn-sm btn-secondary mt-4"
        >
          Clear filters
        </button>
      ) : !hasProducts && (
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
            <ProductExportButton
              backendUrl={backendUrl}
              token={token}
              category={categoryFilter !== "all" ? categoryFilter : null}
              totalProducts={catalogTotal ?? undefined}
            />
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
          const count = viewCounts?.[v.key] ?? 0;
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
                {viewCounts ? count : "–"}
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div ref={resultsRef} className="flex flex-col lg:flex-row lg:items-center gap-2.5 scroll-mt-4">
        <div className="relative w-full lg:max-w-sm" role="search">
          {loading && search ? (
            <Loader2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary dark:text-primary-300 pointer-events-none animate-spin" aria-hidden />
          ) : (
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary dark:text-primary-300 pointer-events-none" aria-hidden />
          )}
          <input
            ref={searchRef}
            type="text"
            placeholder="Search by name or SKU"
            aria-label="Search products by name or SKU"
            value={searchTerm}
            maxLength={MAX_SEARCH_LENGTH}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={onSearchKeyDown}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className={`form-input form-input-sm pl-10 pr-10 truncate font-medium placeholder:font-normal placeholder:text-ink-muted shadow-luxury-sm ring-3 hover:border-primary/70 focus:border-primary focus:ring-4 focus:ring-primary/15 ${
              searchTerm
                ? "border-primary ring-primary/12 bg-primary-50 dark:bg-primary/10"
                : "border-primary/45 ring-primary/6 bg-surface"
            }`}
          />
          {searchTerm ? (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-primary dark:text-primary-300 hover:bg-primary/10 cursor-pointer transition"
              aria-label="Clear search"
              title="Clear search (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border border-primary/25 bg-primary-50 text-[10px] font-semibold text-primary dark:bg-primary/15 dark:text-primary-300 font-body pointer-events-none">
              /
            </kbd>
          )}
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

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortOption)} className={selectClass} aria-label="Sort products">
            {search && <option value="relevance">Best match</option>}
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
          <span className="text-xs text-ink-muted" aria-live="polite" aria-atomic="true">
            <span className="font-heading font-semibold text-ink tabular-nums">{matchTotal}</span>
            {catalogTotal !== null && matchTotal !== catalogTotal && <> of {catalogTotal}</>}{" "}
            {(catalogTotal !== null && matchTotal !== catalogTotal ? catalogTotal : matchTotal) === 1 ? "product" : "products"}
          </span>
        </div>
      </div>

      {/* Product table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-base table-stack md:whitespace-nowrap">
            <thead className="table-head">
              <tr className="select-none">
                <th className="py-3 px-5">
                  <SortHeader col="name" asc="name-asc" desc="name-desc" label="Product" />
                </th>
                <th className="py-3 px-4">Variants</th>
                <th className="py-3 px-4 text-right">
                  <SortHeader col="price" asc="price-asc" desc="price-desc" label="Price" align="right" />
                </th>
                <th className="py-3 px-4">
                  <SortHeader col="stock" asc="stock-asc" desc="stock-desc" label="Stock" />
                </th>
                <th className="py-3 px-4 md:max-lg:hidden">
                  <SortHeader col="date" asc="date-asc" desc="date-desc" label="Added" />
                </th>
                <th className="py-3 px-5 w-px" aria-label="Actions" />
              </tr>
            </thead>

            <tbody className={loading && list.length > 0 ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={loading}>
              {loading && list.length === 0 ? (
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
                    <td className="px-4"><div className="h-3 w-24 rounded-full bg-canvas-muted" /></td>
                    <td className="px-4"><div className="h-3.5 w-12 rounded-full bg-canvas-muted ml-auto" /></td>
                    <td className="px-4"><div className="h-3 w-20 rounded-full bg-canvas-muted" /></td>
                    <td className="px-4 md:max-lg:hidden"><div className="h-3 w-20 rounded-full bg-canvas-muted" /></td>
                    <td className="px-5" />
                  </tr>
                ))
              ) : list.length === 0 ? (
                <tr>
                  <td colSpan={colCount}>{emptyState}</td>
                </tr>
              ) : (
                list.map((item, idx) => {
                  const rawImg = Array.isArray(item.image) ? item.image[0] : item.image;
                  const stock = stockOf(item);
                  const variants = summarizeVariants(item, search);
                  const variantAlerts = [
                    variants.out > 0 && `${variants.out} out`,
                    variants.low > 0 && `${variants.low} low`,
                  ].filter(Boolean);

                  return (
                    <tr key={item._id || idx} className="table-row group">
                      {/* Product */}
                      <td data-stack="title" className="py-3 px-5 md:max-w-0 md:w-full">
                        <div className="flex items-center gap-3 min-w-0">
                          <ProductThumb src={getImageSrc(rawImg)} alt={item.name} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Link
                                href={marketingHref(item._id)}
                                className="text-sm font-semibold text-ink truncate hover:text-primary hover:underline underline-offset-2 text-left"
                                title={`${item.name}: open the marketing report`}
                              >
                                {search ? <Highlighted parts={highlightName(item.name, search)} /> : item.name}
                              </Link>
                              {item.bestseller && (
                                <Star className="w-3.5 h-3.5 shrink-0 fill-accent text-accent" aria-label="Bestseller" />
                              )}
                            </div>
                            <p className="text-xs text-ink-muted truncate">
                              {item.category}
                              {variants.sku && (
                                <>
                                  <span className="mx-1.5 text-ink-faint">·</span>
                                  <span className="font-mono text-[11px] text-ink-secondary">
                                    {search ? <Highlighted parts={highlightSku(variants.sku, search)} /> : variants.sku}
                                  </span>
                                  {variants.moreSkus > 0 && (
                                    <span className="ml-1 text-[11px] text-ink-faint">+{variants.moreSkus}</span>
                                  )}
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Variants */}
                      <td data-label="Variants" className="px-4">
                        {variants.options.length > 1 ? (
                          <>
                            <div className="text-sm font-medium text-ink tabular-nums">
                              {variants.options.length} variants
                            </div>
                            <div
                              className="text-xs text-ink-muted truncate md:max-w-[11rem]"
                              title={variants.options.join(", ")}
                            >
                              {variants.options.join(" · ")}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-sm text-ink-secondary truncate md:max-w-[11rem]">
                              {variants.options[0] || "Single"}
                            </div>
                            {variants.options.length === 1 && (
                              <div className="text-xs text-ink-muted">1 variant</div>
                            )}
                          </>
                        )}
                        {variants.notOnSale > 0 && (
                          <div className="text-[11px] text-ink-faint">
                            +{variants.notOnSale} not on sale
                          </div>
                        )}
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
                        {/* A healthy total can hide a variant that has run out */}
                        {stock > 0 && variantAlerts.length > 0 && (
                          <div
                            className={`mt-1 text-[11px] font-medium ${
                              variants.out > 0 ? "text-status-danger" : "text-status-warning"
                            }`}
                          >
                            Variants: {variantAlerts.join(", ")}
                          </div>
                        )}
                      </td>

                      {/* Added */}
                      <td data-label="Added" className="px-4 whitespace-nowrap md:max-lg:hidden">
                        <div className="text-sm text-ink-secondary tabular-nums">{formatDate(item.date)}</div>
                        {item.date ? (
                          <div className="text-[11px] text-ink-muted">{formatRelative(item.date)}</div>
                        ) : null}
                      </td>

                      {/* Actions */}
                      <td data-stack="actions" className="px-5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-0.5 md:pointer-fine:opacity-0 md:pointer-fine:group-hover:opacity-100 md:pointer-fine:focus-within:opacity-100 transition">
                          <Link
                            href={marketingHref(item._id)}
                            className="btn btn-ghost btn-icon p-2 text-ink-muted"
                            title="Marketing report"
                            aria-label="Marketing report"
                          >
                            <TrendingUp className="w-4 h-4" />
                          </Link>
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
        {(pagination?.totalPages ?? 1) > 1 && (
          <div className="px-4 sm:px-5 border-t border-border">
            <Pagination pagination={pagination} onPageChange={goToPage} loading={loading} />
          </div>
        )}
      </div>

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
