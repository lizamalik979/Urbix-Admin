/** A product category. Categories are flat: there are no sub-categories. */
export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  /** Legacy: older categories may carry an emoji; new ones use `image` instead. */
  emoji?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * What CategoryModal is opened with: a full Category (edit mode) or a partial
 * draft without `_id` (create mode).
 */
export type CategoryDraft = Partial<Category>;

/** Body sent to POST /api/v1/category and PUT /api/v1/category/:id. */
export interface CategoryPayload {
  name: string;
  slug: string;
  description: string;
  image: string;
}

/** Backend `ApiResponse` envelope used by the category endpoints. */
export interface CategoryApiResponse<T> {
  success: boolean;
  message?: string;
  statusCode?: number;
  data: T;
}
