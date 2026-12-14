'use client';

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { Eye, Sparkles } from "lucide-react";
import { useAdminAuth } from "../../context/AdminAuthContext";
import ProductImageGallery, {
  galleryImageRef,
  galleryItemsFromFiles,
} from "../../components/ProductImageGallery";
import VariantsSection from "../../components/variants/VariantsSection";
import VariantIssueSummary from "../../components/variants/VariantIssueSummary";
import StorefrontPreview from "../../components/variants/StorefrontPreview";
import ProductSpecificationsCard from "../../components/ProductSpecificationsCard";
import {
  emptySpecifications,
  hasSpecificationErrors,
  specificationsPayload,
  validateSpecifications,
} from "../../lib/productSpecifications";
import { pickerImagesFor, uploadProductAndVariantImages } from "../../lib/productImages";
import { createAttribute, savedAttributes, totalStock, usableAttributes, variantsPayload } from "../../lib/variants/model";
import { createEditorState, variantEditorReducer } from "../../lib/variants/reducer";
import {
  hasBlockingIssues,
  issuesFromServer,
  mergeResults,
  validateVariants,
  type ValidationResult,
} from "../../lib/variants/validation";
import { categoryConfig } from "../../lib/variants/categoryConfig";
import { sellsVariants, withProductAsFirst } from "../../lib/variants/productVariant";
import { productRowId } from "../../components/variants/ProductVariantRow";
import { Button, Badge, PageHeader, Dropdown } from "../../components/ui";
import type { ApiError } from "../../types";
import type { Category, GalleryImage, VariantPickerImage } from "../../types/product";
import type { SectionKey } from "../../types/variant";

interface CategoryListResponse {
  success: boolean;
  data?: Category[];
}

interface AddProductResponse {
  success: boolean;
  message?: string;
}

/** The error body of a rejected save; `errors` lists variant problems field by field. */
interface SaveErrorBody {
  message?: string;
  errors?: unknown;
}

const NO_ISSUES: ValidationResult = { byVariant: {}, product: [] };
const freshEditor = (attribute = "Weight") => createEditorState([createAttribute(attribute)]);

export default function Add() {
  const { token, backendUrl, currency: currencySetting } = useAdminAuth();
  const currency = currencySetting || "₹";

  // Images
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  // Photos uploaded for a single variant: saved with that variant only, not with the product's images
  const [variantPhotos, setVariantPhotos] = useState<GalleryImage[]>([]);

  // Core product details
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState(0);
  const [stock, setStock] = useState(50);
  const [bestseller, setBestseller] = useState(false);
  // Weight, servings, shelf life, ingredients and benefits, shared by every variant
  const [specifications, setSpecifications] = useState(emptySpecifications);
  const specErrors = useMemo(() => validateSpecifications(specifications), [specifications]);

  // Categories from the API
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [category, setCategory] = useState("");
  const [categoryLoading, setCategoryLoading] = useState(true);

  // Attributes and variants: one reducer (lib/variants/reducer.ts)
  const [editor, dispatch] = useReducer(variantEditorReducer, undefined, () => freshEditor());
  const [showRequired, setShowRequired] = useState(false);
  const [serverIssues, setServerIssues] = useState<ValidationResult>(NO_ISSUES);
  const [submitting, setSubmitting] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const variantsRef = useRef<HTMLDivElement>(null);

  // The gallery as picker images; "upload:<id>" refs become real URLs once the images are uploaded on save
  // The product's images, then the photos uploaded for single variants ("upload:<id>" refs become URLs on save)
  const pickerImages = useMemo<VariantPickerImage[]>(() => pickerImagesFor(gallery, variantPhotos), [gallery, variantPhotos]);
  const productImageRefs = useMemo(() => gallery.map(galleryImageRef), [gallery]);

  // The product is variant 1: its stock and photos are copied into it (lib/variants/productVariant.ts)
  const view = useMemo(
    () => ({ ...editor, variants: withProductAsFirst(editor.variants, { stock, imageIds: productImageRefs }) }),
    [editor, stock, productImageRefs]
  );
  // Without attribute values it is just a product, published with no variants
  const hasVariants = sellsVariants(view.attributes, view.variants);
  const shownStock = hasVariants ? totalStock(view.variants) : stock;

  // Variants drop images that were removed from the gallery
  useEffect(() => {
    dispatch({ type: "pruneImages", knownRefs: pickerImages.map((img) => img.ref) });
  }, [pickerImages]);

  // What the server reported applies to the variants as they were sent
  useEffect(() => {
    setServerIssues(NO_ISSUES);
  }, [editor.variants, editor.attributes]);

  const knownImages = useMemo(() => new Set(pickerImages.map((img) => img.ref)), [pickerImages]);
  const clientIssues = useMemo(
    () => (hasVariants ? validateVariants(view.attributes, view.variants, { defaultPrice: price, knownImages }) : NO_ISSUES),
    [hasVariants, view, price, knownImages]
  );
  const issues = useMemo(() => mergeResults(clientIssues, serverIssues), [clientIssues, serverIssues]);

  const onUploadImages = useCallback((files: FileList) => {
    const items = galleryItemsFromFiles(files);
    setVariantPhotos((prev) => [...prev, ...items]);
    return items.map(galleryImageRef);
  }, []);

  // Categories
  const fetchCategories = useCallback(async () => {
    try {
      setCategoryLoading(true);
      const res = await axios.get<CategoryListResponse>(backendUrl + "/api/v1/category");
      if (res.data.success && Array.isArray(res.data.data)) {
        const mainCats = res.data.data;
        setCategoriesList(mainCats);
        setCategory((prev) => prev || (mainCats.length > 0 ? mainCats[0].name : ""));
      }
    } catch (err) {
      const error = err as ApiError;
      console.warn("Failed to load categories from API:", error.message);
    } finally {
      setCategoryLoading(false);
    }
  }, [backendUrl]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  // A new product starts with the category's usual attribute (e.g. Volume for beverages)
  useEffect(() => {
    if (!category) return;
    const wanted = categoryConfig(category)?.defaultAttribute || "Weight";
    const only = editor.attributes.length === 1 ? editor.attributes[0] : null;
    if (only && only.values.length === 0 && editor.variants.length === 0 && only.name !== wanted) {
      dispatch({ type: "renameAttribute", attributeId: only.id, name: wanted });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the category changes
  }, [category]);

  const jumpTo = (variantId: string, section: SectionKey) => {
    // Variant 1 is the product: its options are in the product's row of the variants card
    if (variantId === view.variants[0]?.id) {
      document.getElementById(productRowId("add"))?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    dispatch({ type: "focus", id: variantId, section });
  };

  const showSummary = () =>
    requestAnimationFrame(() => {
      summaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      summaryRef.current?.focus({ preventScroll: true });
    });

  const resetForm = () => {
    setName("");
    setDescription("");
    setPrice("");
    setDiscount(0);
    setStock(50);
    setBestseller(false);
    setSpecifications(emptySpecifications());
    setGallery([]);
    setVariantPhotos([]);
    dispatch({ type: "reset", state: freshEditor(categoryConfig(category)?.defaultAttribute || "Weight") });
    setShowRequired(false);
    setServerIssues(NO_ISSUES);
  };

  const onSubmitHandler = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (gallery.length === 0) {
      toast.error("Please upload at least one product image.");
      return;
    }
    const finalCategory = category.trim();
    if (!finalCategory) {
      toast.error("Product category is required.");
      return;
    }
    // Attribute values but no option picked for the product itself
    const unpicked = usableAttributes(editor.attributes);
    if (!hasVariants && unpicked.length > 0) {
      toast.error(`Choose this product's ${unpicked[0].name} under Variants, or remove the attribute values.`);
      document.getElementById(productRowId("add"))?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (hasSpecificationErrors(specErrors)) {
      toast.error("Please fix the highlighted product specifications.");
      document.getElementById("add-specifications")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    setShowRequired(true);
    if (hasBlockingIssues(clientIssues)) {
      const count = clientIssues.product.length + Object.keys(clientIssues.byVariant).length;
      toast.error(`Publishing is blocked: ${count} thing${count === 1 ? "" : "s"} to fix, listed at the top.`);
      showSummary();
      return;
    }

    const attributes = hasVariants ? savedAttributes(view.attributes, view.variants) : [];
    const sizeAttr = attributes.find((a) => ["size", "sizes"].includes(a.name.toLowerCase()));

    try {
      setSubmitting(true);
      // 1. Store the images (through the backend) and get their public URLs
      const { images, resolveImage } = await uploadProductAndVariantImages(backendUrl, token, gallery, variantPhotos, view.variants);

      // 2. Save the product with those URLs
      const res = await axios.post<AddProductResponse>(
        backendUrl + "/api/v1/product/add",
        {
          name: name.trim(),
          description: description.trim(),
          price,
          discount,
          stock: shownStock,
          category: finalCategory,
          bestseller,
          attributes,
          sizes: sizeAttr ? sizeAttr.values : [],
          images,
          specifications: specificationsPayload(specifications),
          variants: hasVariants
            ? variantsPayload(view.attributes, view.variants, { defaultPrice: price, productName: name, resolveImage })
            : [],
        },
        { headers: { token } }
      );

      if (res.data.success) {
        toast.success(res.data.message || "Product added successfully!");
        resetForm();
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      const error = err as ApiError;
      const body = error.response?.data as SaveErrorBody | undefined;
      const fromServer = issuesFromServer(body?.errors, editor.attributes, editor.variants);
      if (hasBlockingIssues(fromServer)) {
        setServerIssues(fromServer);
        showSummary();
      }
      toast.error(body?.message || error.message || "Failed to publish product");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 space-y-6 pb-20">
      <PageHeader
        title="Add New Product"
        subtitle="Publish catalog products with tailored attributes and variants."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Catalog", href: "/list" },
          { label: "Add Product" },
        ]}
        actions={
          <Button
            type="submit"
            form="add-product-form"
            variant="primary"
            size="md"
            disabled={submitting}
            loading={submitting}
            className="hidden sm:inline-flex"
          >
            Publish Product
          </Button>
        }
      />

      <form id="add-product-form" onSubmit={onSubmitHandler} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: the product */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            {showRequired && (
              <VariantIssueSummary
                ref={summaryRef}
                issues={issues}
                attributes={view.attributes}
                variants={view.variants}
                onJump={jumpTo}
                onJumpToAttributes={() => variantsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              />
            )}

            {/* 1. Product images (any number; the first is the cover) */}
            <div className="card p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
                <div>
                  <h3 className="text-h4">Editorial Lookbook &amp; Imagery</h3>
                  <p className="text-sm text-ink-muted mt-0.5">
                    Add as many high-resolution photos as you need with the + tile. Drag to reorder; the first image is the cover.
                    Each variant picks its own photos from these.
                  </p>
                </div>
                {gallery.length > 0 && (
                  <Badge variant="accent" size="sm" className="hidden sm:inline-flex">
                    {gallery.length} image{gallery.length === 1 ? "" : "s"}
                  </Badge>
                )}
              </div>
              <ProductImageGallery id="add-gallery" images={gallery} onChange={setGallery} />
            </div>

            {/* 2. Name & description */}
            <div className="card p-5 sm:p-6 space-y-5">
              <div>
                <label htmlFor="add-name" className="form-label block mb-1.5">
                  Product Title <span className="text-status-danger">*</span>
                </label>
                <input
                  id="add-name"
                  onChange={(e) => setName(e.target.value)}
                  value={name}
                  className="form-input"
                  type="text"
                  placeholder="e.g. Kettle Cooked Potato Chips"
                  required
                />
              </div>
              <div>
                <label htmlFor="add-description" className="form-label block mb-1.5">
                  Product Description <span className="text-status-danger">*</span>
                </label>
                <textarea
                  id="add-description"
                  onChange={(e) => setDescription(e.target.value)}
                  value={description}
                  className="form-input"
                  placeholder="What it is, how it tastes, what makes it special…"
                  required
                />
              </div>
            </div>

            {/* 3. Category, default price, discount, stock */}
            <div className="card p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
                <div className="sm:col-span-2 xl:col-span-6">
                  <label id="category-label" className="form-label block mb-1.5">
                    Category <span className="text-status-danger">*</span>
                  </label>
                  <Dropdown
                    id="category"
                    aria-labelledby="category-label"
                    value={category}
                    onChange={setCategory}
                    disabled={categoryLoading}
                    placeholder={categoryLoading ? "Loading categories..." : "Select a category"}
                    options={categoriesList.map((cat) => ({ value: cat.name, label: cat.name }))}
                  />
                </div>

                <div className="xl:col-span-2">
                  <label htmlFor="add-price" className="form-label block mb-1.5">
                    Price ({currency}) <span className="text-status-danger">*</span>
                  </label>
                  <input
                    id="add-price"
                    onChange={(e) => setPrice(e.target.value)}
                    value={price}
                    className="form-input font-medium"
                    type="number"
                    min="0.01"
                    step="any"
                    placeholder="180.00"
                    required
                  />
                  {hasVariants && <p className="text-xs text-ink-muted mt-1">Variant 1&apos;s price; also used by variants without their own.</p>}
                </div>

                <div className="xl:col-span-2">
                  <label htmlFor="add-discount" className="form-label block mb-1.5">
                    Discount (%)
                  </label>
                  <input
                    id="add-discount"
                    onChange={(e) => setDiscount(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                    value={discount}
                    className="form-input"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="0"
                  />
                  {hasVariants && <p className="text-xs text-ink-muted mt-1">For variants without an MRP.</p>}
                </div>

                <div className="xl:col-span-2">
                  <label htmlFor="add-stock" className="form-label block mb-1.5">
                    Stock Units <span className="text-status-danger">*</span>
                  </label>
                  <input
                    id="add-stock"
                    onChange={(e) => setStock(Math.max(0, parseInt(e.target.value) || 0))}
                    value={stock}
                    className="form-input font-medium"
                    type="number"
                    min="0"
                    placeholder="50"
                    required
                  />
                  {hasVariants && <p className="text-xs text-ink-muted mt-1">Variant 1&apos;s stock. {shownStock} units across all variants.</p>}
                </div>
              </div>
            </div>

            {/* 4. Specifications */}
            <ProductSpecificationsCard
              id="add"
              value={specifications}
              onChange={setSpecifications}
              errors={specErrors}
              hasVariants={hasVariants}
            />

            {/* 5. Bestseller */}
            <div className="card px-5 py-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <input
                  onChange={() => setBestseller((prev) => !prev)}
                  checked={bestseller}
                  type="checkbox"
                  id="bestseller"
                  className="w-4 h-4 cursor-pointer"
                />
                <label htmlFor="bestseller" className="cursor-pointer text-sm font-semibold text-ink">
                  Feature as Atelier Signature / Bestseller
                </label>
              </div>
              <Sparkles className="w-4 h-4 text-primary" aria-hidden />
            </div>
          </div>

          {/* Right: live storefront preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-[96px] space-y-4">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span className="nav-label text-ink-muted flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-primary" aria-hidden />
                Live Storefront Preview
              </span>
              <Badge variant="accent" size="sm">
                Client View
              </Badge>
            </div>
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
              variants={hasVariants ? view.variants : []}
            />
          </div>
        </div>

        {/* Variants & attributes: full width */}
        <div ref={variantsRef} className="card p-5 sm:p-6 space-y-5 scroll-mt-24">
          <div className="border-b border-border pb-4">
            <h3 className="text-h4">Variants &amp; Bespoke Attributes</h3>
            <p className="text-sm text-ink-muted mt-0.5">
              Optional. Add an attribute (e.g. Weight) to sell this product in more options: the product above is variant 1, and each extra variant has its own title, price, stock and photos.
            </p>
          </div>
          <VariantsSection
            state={view}
            dispatch={dispatch}
            idPrefix="add"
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
        </div>

        <div className="sm:hidden pt-2">
          <Button type="submit" disabled={submitting} loading={submitting} variant="primary" size="lg" className="w-full">
            Publish Product
          </Button>
        </div>
      </form>
    </div>
  );
}
