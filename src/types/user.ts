import type { ApiPagination } from "./index";

/** Platform account role. */
export type UserRole = 'user' | 'admin';

/** Role tab on the users page ('all' = no filter). */
export type UserRoleFilter = 'all' | UserRole;

/** A platform account as returned by GET /api/v1/user/all. */
export interface User {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: UserRole;
  twoFactorEnabled?: boolean;
  createdAt?: string;
}

/** GET /api/v1/user/all?page=&limit=&role=&search= */
export interface UserListResponse {
  success: boolean;
  message?: string;
  data?: {
    users?: User[];
    total?: number;
    /** Accounts per role among those matching the search (the role tab doesn't narrow them). */
    counts?: Record<UserRoleFilter, number>;
  };
  pagination?: ApiPagination;
}

/** POST /api/v1/user/create, /update-user and /delete */
export interface UserMutationResponse {
  success: boolean;
  message?: string;
}
