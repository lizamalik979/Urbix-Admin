import type { AxiosError } from 'axios';

/** Roles the backend encodes in the admin JWT. */
export type AdminRole = 'admin';

/** Decoded payload of the admin JWT stored in localStorage. */
export interface AdminUser {
  id?: string;
  name?: string;
  email?: string;
  role?: AdminRole;
  /** Expiry in epoch seconds; absent when the token has no client-side expiry. */
  exp?: number;
  iat?: number;
}

/** Shape of the JSON error body the backend returns. */
export interface ApiErrorBody {
  success?: boolean;
  message?: string;
}

/** Axios error carrying the backend's error body. Use as `catch (err) { const error = err as ApiError; ... }`. */
export type ApiError = AxiosError<ApiErrorBody>;

/** Server pagination block returned by list endpoints. */
export interface ApiPagination {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  hasNextPage?: boolean;
  /** Numbered paging stops here; go further with a cursor (GET /product/list). */
  maxPage?: number;
  /** Cursor paging: pass back as `cursor` for the next page; null on the last page. */
  nextCursor?: string | null;
}
