/** Parent category as populated by the backend (`populate('parentCategory', 'name slug emoji')`). */
export interface CategoryParentRef {
  _id: string;
  name?: string;
  slug?: string;
  emoji?: string;
}

/** A product taxonomy node: a primary department (no parent) or a sub-category. */
export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  emoji?: string;
  /** Populated parent, raw parent id, or null/absent for a primary department. */
  parentCategory?: string | CategoryParentRef | null;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * What CategoryModal is opened with: a full Category (edit mode) or a partial
 * draft without `_id` (create mode, e.g. `{ parentCategory: parentId }`).
 */
export type CategoryDraft = Partial<Category>;

/** Body sent to POST /api/v1/category and PUT /api/v1/category/:id. */
export interface CategoryPayload {
  name: string;
  slug: string;
  parentCategory: string | null;
  emoji: string;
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
