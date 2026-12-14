'use client';

import React, { use, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { BarChart3, Eye, ImageIcon, Package, Sparkles } from "lucide-react";
import { useAdminAuth } from "../../../../context/AdminAuthContext";
import ProductImageGallery, {
  galleryFromUrls,
  galleryImageRef,
  galleryItemsFromFiles,
} from "../../../../components/ProductImageGallery";
import VariantsSection from "../../../../components/variants/VariantsSection";
import VariantIssueSummary from "../../../../components/variants/VariantIssueSummary";
import StorefrontPreview from "../../../../components/variants/StorefrontPreview";
import ProductSpecificationsCard from "../../../../components/ProductSpecificationsCard";
import {
  emptySpecifications,
  hasSpecificationErrors,
  specificationsFromProduct,
  specificationsPayload,
  validateSpecifications,
} from "../../../../lib/productSpecifications";
import { pickerImagesFor, uploadProductAndVariantImages } from "../../../../lib/productImages";
import {
  attributesFromProduct,
  lowestActivePrice,
  savedAttributes,
  totalStock,
  usableAttributes,
  variantsFromLegacy,
  variantsFromProduct,
  variantsPayload,
} from "../../../../lib/variants/model";
import { createEditorState, variantEditorReducer } from "../../../../lib/variants/reducer";
import { productFirst, sellsVariants, withProductAsFirst } from "../../../../lib/variants/productVariant";
import { productRowId } from "../../../../components/variants/ProductVariantRow";
import {
  hasBlockingIssues,
  issuesFromServer,
  mergeResults,
  validateVariants,
  type ValidationResult,
} from "../../../../lib/variants/validation";
import { Badge, Button, Dropdown, EmptyState, PageHeader } from "../../../../components/ui";
import type { ApiError } from "../../../../types";
import type { Category, GalleryImage, Product, ProductAttribute, ProductImage, VariantPickerImage } from "../../../../types/product";
import type { SectionKey } from "../../../../types/variant";

interface ProductListResponse {
  success: boolean;
  message?: string;
  /** Either the product array itself or a wrapper object, depending on the backend version. */
  data?: Product[] | { products?: Product[] };
}

interface CategoryListResponse {
  success: boolean;
  data?: Category[];
}

interface MutationResponse {
  success: boolean;
  message?: string;
}

/** The error body of a rejected save; `errors` lists variant problems field by field. */
interface SaveErrorBody {
  message?: string;
  errors?: unknown;
}

const NO_ISSUES: ValidationResult = { byVariant: {}, product: [] };

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

const getImageSrc = (img: ProductImage | undefined) =>
  typeof img === "object" && img?.src ? img.src : (img as string | undefined);

/** The product the list page passed along when Edit was clicked, if any. */
function readHandoff(id: string): Product | null {
  try {
    const raw = sessionStorage.getItem(`edit-product:${id}`);
    const parsed = raw ? (JSON.parse(raw) as Product) : null;
    return parsed?._id === id ? parsed : null;
  } catch {
    return null;
  }
}

export default function EditProductPage({ params }: EditProductPageProps) {
  const { id: productId } = use(params);
  const { token, backendUrl, currency = "₹" } = useAdminAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState<number | string>("");
  const [discount, setDiscount] = useState(0);
  const [stock, setStock] = useState(50);
  const [category, setCategory] = useState("General");
  const [bestseller, setBestseller] = useState(false);
  // Weight, servings, shelf life, ingredients and benefits, shared by every variant
  const [specifications, setSpecifications] = useState(emptySpecifications);
  const specErrors = useMemo(() => validateSpecifications(specifications), [specifications]);
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  // Photos uploaded for a single variant: saved with that variant only, not with the product's images
  const [variantPhotos, setVariantPhotos] = useState<GalleryImage[]>([]);
  // Attributes and variants: one reducer (lib/variants/reducer.ts)
  const [editor, dispatch] = useReducer(variantEditorReducer, undefined, () => createEditorState());
  // True while a product saved before variants existed still uses per-option prices and photos
  const [legacyOptions, setLegacyOptions] = useState(false);
  const [showRequired, setShowRequired] = useState(false);
  const [serverIssues, setServerIssues] = useState<ValidationResult>(NO_ISSUES);
  const [initialSnapshot, setInitialSnapshot] = useState<string | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const variantsRef = useRef<HTMLElement>(null);

  const fillForm = useCallback((p: Product) => {
    setName(p.name || "");
    setDescription(p.description || "");
    setPrice(p.price || "");
    setDiscount(p.discount || 0);
    setStock(p.stock !== undefined ? p.stock : 50);
    setCategory(p.category || "General");
    setBestseller(!!p.bestseller);
    setSpecifications(specificationsFromProduct(p));
    const attrs: ProductAttribute[] =
      Array.isArray(p.attributes) && p.attributes.length > 0
        ? p.attributes
        : Array.isArray(p.sizes) && p.sizes.length > 0
          ? [{ name: "Size", values: p.sizes }]
          : [];
    const urls = (p.image || []).map(getImageSrc).filter((src): src is string => Boolean(src));
    setGallery(galleryFromUrls(urls));
    const editorAttributes = attributesFromProduct(attrs);
    const saved = Array.isArray(p.variants) ? p.variants : [];
    // Old variants without photos showed the product cover, so they get it as their image
    // The default variant is the product itself (variant 1): its price and stock are the product's fields
    const variants = productFirst(variantsFromProduct(saved, editorAttributes, { coverRef: urls[0], productName: p.name || "" }));
    const first = variants[0];
    if (first) {
      if (first.sellingPrice.trim() !== "") setPrice(first.sellingPrice);
      setStock(Math.max(0, Math.floor(Number(first.stock) || 0)));
    }
    // Variant photos that aren't product images were uploaded for that variant only
    const productUrls = new Set(urls);
    const own = Array.from(new Set(variants.flatMap((v) => v.imageIds))).filter((url) => !productUrls.has(url));
    setVariantPhotos(galleryFromUrls(own));
    dispatch({ type: "reset", state: createEditorState(editorAttributes, variants) });
    setLegacyOptions(saved.length === 0 && usableAttributes(editorAttributes).length > 0);
  }, []);

  // Load the product (the list endpoint is the only one that returns every editable field) and categories
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        const [productRes, categoryRes] = await Promise.all([
          axios.get<ProductListResponse>(backendUrl + "/api/v1/product/list", { headers: token ? { token } : {} }),
          axios.get<CategoryListResponse>(backendUrl + "/api/v1/category").catch((err: ApiError) => {
            console.warn("Failed to load categories for edit page:", err.message);
            return null;
          }),
        ]);
        if (cancelled) return;
        if (categoryRes?.data.success && Array.isArray(categoryRes.data.data)) setCategories(categoryRes.data.data);
        if (!productRes.data.success) {
          toast.error(productRes.data.message || "Failed to load product");
          return;
        }
        const items = Array.isArray(productRes.data.data) ? productRes.data.data : productRes.data.data?.products || [];
        const found = items.find((p) => p._id === productId) || readHandoff(productId);
        setProduct(found);
        if (found) fillForm(found);
      } catch (err) {
        const error = err as ApiError;
        if (!cancelled) toast.error(error.response?.data?.message || error.message || "Failed to load product");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [backendUrl, token, productId, fillForm]);

  // ---- Unsaved-changes tracking ----
  const snapshot = useMemo(
    () =>
      JSON.stringify({
        name,
        description,
        price: String(price),
        discount,
        stock,
        category,
        bestseller,
        // Blank benefit rows don't count as a change
        specifications: specificationsPayload(specifications),
        attributes: editor.attributes,
        gallery: gallery.map((g) => g.id),
        variantPhotos: variantPhotos.map((g) => g.id),
        variants: editor.variants,
      }),
    [name, description, price, discount, stock, category, bestseller, specifications, editor.attributes, gallery, variantPhotos, editor.variants]
  );
  // Take the baseline after the form has been filled from the loaded product
  useEffect(() => {
    if (product && initialSnapshot === null) setInitialSnapshot(snapshot);
  }, [product, snapshot, initialSnapshot]);
  const dirty = initialSnapshot !== null && snapshot !== initialSnapshot;

  useEffect(() => {
    if (!dirty || saving) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, saving]);

  const leave = (href: string) => {
    if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) return;
    router.push(href);
  };

  // ---- Categories ----
  const topCategories = useMemo(() => {
    const names = categories.map((c) => c.name);
    return category && !names.includes(category) ? [category, ...names] : names;
  }, [categories, category]);

  // ---- Attributes & variants ----
  const startVariants = () => {
    if (!product) return;
    const variants = variantsFromLegacy(product, editor.attributes, { coverRef: gallery[0] ? galleryImageRef(gallery[0]) : undefined });
    // The first combination is the product itself: it takes that combination's price and stock
    if (variants[0]) {
      if (variants[0].sellingPrice.trim() !== "") setPrice(variants[0].sellingPrice);
      setStock(Math.max(0, Math.floor(Number(variants[0].stock) || 0)));
    }
    dispatch({ type: "reset", state: createEditorState(editor.attributes, variants) });
    setLegacyOptions(false);
  };

  // ---- Images ----
  // The product's images, then the photos uploaded for single variants ("upload:<id>" refs become URLs on save)
  const pickerImages = useMemo<VariantPickerImage[]>(() => pickerImagesFor(gallery, variantPhotos), [gallery, variantPhotos]);
  const productImageRefs = useMemo(() => gallery.map(galleryImageRef), [gallery]);

  // The product is variant 1: its stock and photos are copied into it (lib/variants/productVariant.ts)
  const view = useMemo(
    () => ({ ...editor, variants: withProductAsFirst(editor.variants, { stock, imageIds: productImageRefs }) }),
    [editor, stock, productImageRefs]
  );
  // Without attribute values it is just a product, saved with no variants
  const variantsOn = sellsVariants(view.attributes, view.variants);
  // Older products keep their per-option prices and photos until variants are set up
  const sendVariants = !legacyOptions || variantsOn;
  const shownStock = variantsOn ? totalStock(view.variants) : stock;

  // Variants drop images that were removed from the gallery
  useEffect(() => {
    if (gallery.length > 0 || product) dispatch({ type: "pruneImages", knownRefs: pickerImages.map((img) => img.ref) });
  }, [pickerImages, gallery.length, product]);

  const onUploadImages = useCallback((files: FileList) => {
    const items = galleryItemsFromFiles(files);
    setVariantPhotos((prev) => [...prev, ...items]);
    return items.map(galleryImageRef);
  }, []);

  // ---- Validation ----
  useEffect(() => {
    setServerIssues(NO_ISSUES);
  }, [editor.variants, editor.attributes]);
  const knownImages = useMemo(() => new Set(pickerImages.map((img) => img.ref)), [pickerImages]);
  const clientIssues = useMemo(
    () => (variantsOn ? validateVariants(view.attributes, view.variants, { defaultPrice: price, knownImages }) : NO_ISSUES),
    [variantsOn, view, price, knownImages]
  );
  const issues = useMemo(() => mergeResults(clientIssues, serverIssues), [clientIssues, serverIssues]);
  const jumpTo = (variantId: string, section: SectionKey) => {
    // Variant 1 is the product: its options are in the product's row of the variants card
    if (variantId === view.variants[0]?.id) {
      document.getElementById(productRowId("edit"))?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    dispatch({ type: "focus", id: variantId, section });
  };
  const showSummary = () =>
    requestAnimationFrame(() => {
      summaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      summaryRef.current?.focus({ preventScroll: true });
    });

  const listPrice = variantsOn ? lowestActivePrice(view.variants, price) ?? (Number(price) || 0) : Number(price) || 0;

  // ---- Save ----
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!product) return;
    if (!name.trim() || !price) {
      toast.error("Product name and price are required");
      return;
    }
    if (gallery.length === 0) {
      toast.error("Please add at least one product image.");
      return;
    }
    // Attribute values but no option picked for the product itself
    const unpicked = usableAttributes(editor.attributes);
    if (!legacyOptions && !variantsOn && unpicked.length > 0) {
      toast.error(`Choose this product's ${unpicked[0].name} under Variants, or remove the attribute values.`);
      document.getElementById(productRowId("edit"))?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (hasSpecificationErrors(specErrors)) {
      toast.error("Please fix the highlighted product specifications.");
      document.getElementById("edit-specifications")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setShowRequired(true);
    if (sendVariants && hasBlockingIssues(clientIssues)) {
      const count = clientIssues.product.length + Object.keys(clientIssues.byVariant).length;
      toast.error(`Saving is blocked: ${count} thing${count === 1 ? "" : "s"} to fix, listed at the top.`);
      showSummary();
      return;
    }

    try {
      setSaving(true);
      // Older products not yet on variants keep every listed value
      const cleanedAttrs: ProductAttribute[] = variantsOn
        ? savedAttributes(view.attributes, view.variants)
        : legacyOptions
          ? usableAttributes(editor.attributes).map((a) => ({ name: a.name, values: a.values }))
          : [];
      const sizeAttr = cleanedAttrs.find((a) => ["size", "sizes"].includes(a.name.toLowerCase()));

      // 1. Upload new files (in batches) and build the final, ordered image list
      const { images, resolveImage } = await uploadProductAndVariantImages(backendUrl, token, gallery, variantPhotos, view.variants);

      // 2. Save; `images` replaces the whole list, so it carries the kept images in their new order
      const res = await axios.post<MutationResponse>(
        backendUrl + "/api/v1/product/update",
        {
          id: product._id,
          name: name.trim(),
          description: description.trim(),
          price: price === "" ? undefined : price,
          discount,
          // With variants the total is their sum (the server derives it)
          stock: variantsOn ? undefined : stock,
          category,
          bestseller,
          attributes: cleanedAttrs,
          // Legacy sizes were loaded as a Size attribute, so removing that attribute clears them
          sizes: sizeAttr ? sizeAttr.values : [],
          images,
          // Replaces every specification (fields left blank are cleared)
          specifications: specificationsPayload(specifications),
          // Older products keep their stored per-option prices and photos until variants are set up
          // A plain product is saved with no variants
          variants: sendVariants
            ? variantsOn
              ? variantsPayload(view.attributes, view.variants, { defaultPrice: price, productName: name, resolveImage })
              : []
            : undefined,
        },
        { headers: { token } }
      );

      if (res.data.success) {
        toast.success("Product updated successfully!");
        setInitialSnapshot(snapshot);
        router.push("/list");
      } else {
        toast.error(res.data.message || "Failed to update product");
      }
    } catch (err) {
      const error = err as ApiError;
      const body = error.response?.data as SaveErrorBody | undefined;
      const fromServer = issuesFromServer(body?.errors, editor.attributes, editor.variants);
      if (hasBlockingIssues(fromServer)) {
        setServerIssues(fromServer);
        showSummary();
      }
      toast.error(body?.message || error.message || "Failed to update product");
    } finally {
      setSaving(false);
    }
  };

  // ---- Render ----
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-primary border-t-transparent"></div>
        <p className="text-xs text-ink-muted mt-4">Loading product...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="card p-12 text-center max-w-lg mx-auto">
        <EmptyState
          icon={<Package className="w-10 h-10" />}
          title="Product not found"
          description="This product may have been deleted from the catalog."
          actionLabel="Back to products"
          actionHref="/list"
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-full min-w-0 pb-24 sm:pb-12">
      <PageHeader
        title="Edit Product"
        subtitle={product.name}
        badge={dirty ? <Badge variant="warning" size="sm">Unsaved changes</Badge> : null}
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Catalog", href: "/list" },
          { label: "Edit Product" },
        ]}
        actions={
          <>
            <Link href={`/product-dashboard/${product._id}`} className="btn btn-sm btn-ghost">
              <BarChart3 className="w-4 h-4" />
              Insights
            </Link>
            <Button type="button" variant="secondary" size="md" onClick={() => leave("/list")} className="hidden sm:inline-flex">
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-product-form"
              variant="primary"
              size="md"
              disabled={saving}
              loading={saving}
              className="hidden sm:inline-flex"
            >
              Save Changes
            </Button>
          </>
        }
      />

      <form id="edit-product-form" onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ===== Main column ===== */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6 min-w-0">
            {showRequired && (
              <VariantIssueSummary
                ref={summaryRef}
                issues={issues}
                attributes={editor.attributes}
                variants={editor.variants}
                onJump={jumpTo}
                onJumpToAttributes={() => variantsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              />
            )}
            {/* Images */}
            <section className="card p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <h3 className="text-h4">Product Images</h3>
                  <p className="text-sm text-ink-muted mt-0.5">
                    Add as many photos as you need with the + tile. Drag to reorder; the first image is the cover.
                  </p>
                </div>
                <Badge variant="neutral" size="sm" className="shrink-0">
                  <ImageIcon className="w-3 h-3" />
                  {gallery.length}
                </Badge>
              </div>
              <ProductImageGallery id="edit-gallery" images={gallery} onChange={setGallery} />
            </section>

            {/* Details */}
            <section className="card p-5 sm:p-6 space-y-5">
              <h3 className="text-h4 border-b border-border pb-4">Product Details</h3>
              <div>
                <label htmlFor="edit-name" className="form-label block mb-1.5">
                  Product Name <span className="text-status-danger">*</span>
                </label>
                <input
                  id="edit-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="form-input"
                  required
                />
              </div>
              <div>
                <label htmlFor="edit-description" className="form-label block mb-1.5">
                  Description <span className="text-status-danger">*</span>
                </label>
                <textarea
                  id="edit-description"
                  rows={6}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="form-input"
                  required
                />
              </div>
            </section>

            {/* Pricing & inventory */}
            <section className="card p-5 sm:p-6 space-y-5">
              <h3 className="text-h4 border-b border-border pb-4">Pricing &amp; Inventory</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="edit-price" className="form-label block mb-1.5">
                    Price ({currency}) <span className="text-status-danger">*</span>
                  </label>
                  <input
                    id="edit-price"
                    type="number"
                    min="1"
                    step="any"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="form-input"
                    required
                  />
                  {variantsOn && <p className="text-xs text-ink-muted mt-1">Variant 1&apos;s price; also used by variants without their own.</p>}
                </div>
                <div>
                  <label htmlFor="edit-discount" className="form-label block mb-1.5">
                    Discount (%)
                  </label>
                  <input
                    id="edit-discount"
                    type="number"
                    min="0"
                    max="100"
                    value={discount}
                    onChange={(e) => setDiscount(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                    className="form-input"
                  />
                </div>
                <div>
                  <label htmlFor="edit-stock" className="form-label block mb-1.5">
                    Stock Units <span className="text-status-danger">*</span>
                  </label>
                  <input
                    id="edit-stock"
                    type="number"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(Math.max(0, parseInt(e.target.value) || 0))}
                    className="form-input"
                    required
                  />
                  {variantsOn && <p className="text-xs text-ink-muted mt-1">Variant 1&apos;s stock. {shownStock} units across all variants.</p>}
                </div>
              </div>
              {variantsOn ? (
                <p className="text-sm text-ink-muted">
                  Each variant has its own selling price{listPrice > 0 && <>; the cheapest active one is <span className="font-heading font-semibold text-ink">{currency}{listPrice.toLocaleString("en-IN")}</span></>}.
                  {discount > 0 && <> The {discount}% discount applies to variants without an MRP.</>}
                </p>
              ) : (
                listPrice > 0 && (
                  <p className="text-sm text-ink-muted">
                    Customers pay{" "}
                    <span className="font-heading font-semibold text-ink">
                      {currency}
                      {Math.round(listPrice * (1 - (Number(discount) || 0) / 100)).toLocaleString("en-IN")}
                    </span>
                    {discount > 0 && <> after the {discount}% discount</>}.
                  </p>
                )
              )}
            </section>

            {/* Specifications */}
            <ProductSpecificationsCard
              id="edit"
              value={specifications}
              onChange={setSpecifications}
              errors={specErrors}
              hasVariants={variantsOn}
            />
          </div>

          {/* ===== Side column ===== */}
          <aside className="lg:col-span-5 xl:col-span-4 space-y-6 min-w-0 lg:sticky lg:top-[96px]">
            {/* Live storefront preview */}
            <div className="space-y-2">
              <span className="nav-label text-ink-muted flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-primary" aria-hidden />
                Live Storefront Preview
              </span>
              <StorefrontPreview
                name={name}
                description={description}
                category={category}
                bestseller={bestseller}
                currency={currency}
                defaultPrice={price}
                productDiscount={discount}
                productStock={stock}
                images={pickerImages}
                attributes={view.attributes}
                specifications={specifications}
                variants={variantsOn ? view.variants : []}
              />
              <p className="text-xs text-ink-muted px-1">
                {gallery.length} image{gallery.length === 1 ? "" : "s"} · {shownStock} in stock
                {variantsOn && ` · ${view.variants.length} variant${view.variants.length === 1 ? "" : "s"}`}
              </p>
            </div>

            {/* Organization */}
            <section className="card p-4 sm:p-5 space-y-4">
              <h3 className="text-h4">Organization</h3>
              <div>
                <label id="edit-category-label" className="form-label block mb-1.5">
                  Category
                </label>
                <Dropdown
                  id="edit-category"
                  aria-labelledby="edit-category-label"
                  value={category}
                  onChange={setCategory}
                  options={topCategories.map((c) => ({ value: c, label: c }))}
                />
              </div>
            </section>

            {/* Visibility */}
            <section className="card px-4 py-4 sm:px-5 flex items-center justify-between gap-4">
              <label htmlFor="edit-bestseller" className="flex items-center gap-3 cursor-pointer text-sm font-semibold text-ink">
                <input
                  id="edit-bestseller"
                  type="checkbox"
                  checked={bestseller}
                  onChange={(e) => setBestseller(e.target.checked)}
                  className="w-4 h-4 cursor-pointer"
                />
                Mark as Bestseller
              </label>
              <Sparkles className="w-4 h-4 text-primary" />
            </section>

            <div className="hidden sm:flex lg:flex-col gap-3">
              <Button type="submit" variant="primary" size="md" disabled={saving} loading={saving} className="w-full">
                Save Changes
              </Button>
              <Button type="button" variant="ghost" size="md" onClick={() => leave("/list")} className="w-full">
                Discard &amp; go back
              </Button>
            </div>
          </aside>
        </div>

        {/* Variants: full width */}
        <section ref={variantsRef} className="card p-5 sm:p-6 space-y-5 scroll-mt-24">
          <div className="border-b border-border pb-4">
            <h3 className="text-h4">Variants &amp; Bespoke Attributes</h3>
            <p className="text-sm text-ink-muted mt-0.5">
              Optional. Add an attribute (e.g. Weight) to sell this product in more options: the product above is variant 1, and each extra variant has its own title, price, stock and photos.
            </p>
          </div>

          {legacyOptions && !variantsOn && (
            <div className="p-4 rounded-lg border border-status-warning-border bg-status-warning-bg space-y-2">
              <p className="text-sm font-semibold text-ink">This product uses the older per-option pricing</p>
              <p className="text-xs text-ink-secondary">
                It sells every combination at the base price plus per-option adjustments, from one shared stock count.
                Set up variants to give each combination its own price, stock and photos. Prices and photos are
                carried over; please check the stock numbers before saving.
              </p>
              <Button type="button" variant="primary" size="sm" onClick={startVariants}>
                Set up variants
              </Button>
            </div>
          )}

          <VariantsSection
            state={view}
            dispatch={dispatch}
            idPrefix="edit"
            currency={currency}
            defaultPrice={price}
            productDiscount={discount}
            productName={name}
            productStock={stock}
            productDescription={description}
            category={category}
            images={pickerImages}
            issues={issues}
            showRequired={showRequired}
            onUploadImages={onUploadImages}
          />
        </section>


        {/* Mobile action bar */}
        <div className="sm:hidden fixed inset-x-0 bottom-0 z-40 bg-surface border-t border-border p-3 flex gap-3">
          <Button type="button" variant="secondary" size="md" onClick={() => leave("/list")} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="md" disabled={saving} loading={saving} className="flex-1">
            Save
          </Button>
        </div>
      </form>
    </div>
  );
}
