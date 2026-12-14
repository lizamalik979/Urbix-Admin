import type { AxiosError } from 'axios';

/** Roles the backend encodes in the admin JWT. */
export type AdminRole = 'admin' | 'seller';

/** Decoded payload of the admin/seller JWT stored in localStorage. */
export interface AdminUser {
  id?: string;
  name?: string;
  email?: string;
  role?: AdminRole;
  storeName?: string;
  exp: number;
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
}
