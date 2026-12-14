import axios from "axios";
import type { GalleryImage, VariantPickerImage } from "../types/product";

interface UploadImagesResponse {
  success: boolean;
  message?: string;
  data?: { urls?: string[] };
}

/**
 * Files sent per upload request. A product can have any number of images, so they are sent in
 * batches; the add form used to send 4 files in one request, so batches of 4 stay within what
 * the upload endpoint is known to accept.
 */
const UPLOAD_BATCH_SIZE = 4;

/**
 * Uploads picked image files to the backend (which stores them on Hostinger) and returns a map
 * from each slot name (e.g. "image1") to its public URL. Slots without a file are skipped.
 */
export async function uploadProductImages(
  backendUrl: string,
  token: string,
  slots: Array<[slot: string, file: File | null | false]>
): Promise<Record<string, string>> {
  const picked = slots.filter((entry): entry is [string, File] => entry[1] instanceof File);
  const result: Record<string, string> = {};

  for (let start = 0; start < picked.length; start += UPLOAD_BATCH_SIZE) {
    const batch = picked.slice(start, start + UPLOAD_BATCH_SIZE);
    const formData = new FormData();
    batch.forEach(([, file]) => formData.append("images", file));

    const res = await axios.post<UploadImagesResponse>(backendUrl + "/api/v1/upload/images", formData, {
      headers: { token },
    });
    const urls = res.data.data?.urls;
    if (!res.data.success || !urls || urls.length !== batch.length) {
      throw new Error(res.data.message || "Image upload failed");
    }
    batch.forEach(([slot], i) => {
      result[slot] = urls[i];
    });
  }
  return result;
}

/**
 * Uploads the gallery's new files and returns the final ordered image URL list, plus the
 * slot → URL map used to resolve `upload:<id>` variant image refs.
 */
export async function uploadGalleryImages(
  backendUrl: string,
  token: string,
  gallery: GalleryImage[]
): Promise<{ images: string[]; uploaded: Record<string, string> }> {
  const uploaded = await uploadProductImages(
    backendUrl,
    token,
    gallery.flatMap((img) => (img.kind === "new" ? [[img.id, img.file] as [string, File]] : []))
  );
  const images = gallery.map((img) => (img.kind === "existing" ? img.url : uploaded[img.id]));
  return { images, uploaded };
}

/**
 * Turns a gallery ref (an image URL, or "upload:<slot>" for a file picked in this session) into the URL
 * saved with the product, or null when that image is no longer in the product's final image list.
 */
export function imageRefResolver(images: string[], uploaded: Record<string, string>): (ref: string) => string | null {
  const kept = new Set(images);
  return (ref) => {
    const url = ref.startsWith("upload:") ? uploaded[ref.slice("upload:".length)] : ref;
    return url && kept.has(url) ? url : null;
  };
}

const refOf = (img: GalleryImage) => (img.kind === "existing" ? img.url : `upload:${img.id}`);
const srcOf = (img: GalleryImage) => (img.kind === "existing" ? img.url : img.previewUrl);

/**
 * Every image a variant can show, for the variant editor: the product's images (in gallery order, the first is
 * the cover), then the photos uploaded for single variants, which are not part of the product's images.
 */
export function pickerImagesFor(gallery: GalleryImage[], variantPhotos: GalleryImage[]): VariantPickerImage[] {
  return [
    ...gallery.map((img, i) => ({
      ref: refOf(img),
      src: srcOf(img),
      label: i === 0 ? "Image 1 (Cover)" : `Image ${i + 1}`,
      source: "product" as const,
    })),
    ...variantPhotos.map((img, i) => ({ ref: refOf(img), src: srcOf(img), label: `Variant photo ${i + 1}`, source: "variant" as const })),
  ];
}

/**
 * Uploads the product's new images and the variant-only photos some variant still uses. Returns the product's
 * image list and a resolver turning any variant image ref into its saved URL.
 */
export async function uploadProductAndVariantImages(
  backendUrl: string,
  token: string,
  gallery: GalleryImage[],
  variantPhotos: GalleryImage[],
  variants: { imageIds: string[] }[]
): Promise<{ images: string[]; resolveImage: (ref: string) => string | null }> {
  const { images, uploaded } = await uploadGalleryImages(backendUrl, token, gallery);
  const used = new Set(variants.flatMap((v) => v.imageIds));
  const own = await uploadGalleryImages(backendUrl, token, variantPhotos.filter((img) => used.has(refOf(img))));
  return { images, resolveImage: imageRefResolver([...images, ...own.images], { ...uploaded, ...own.uploaded }) };
}
