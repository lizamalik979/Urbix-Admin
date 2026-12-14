/** Platform account role. */
export type UserRole = 'user' | 'seller' | 'admin';

/** Role tab on the users page ('all' = no filter). */
export type UserRoleFilter = 'all' | UserRole;

/** A platform account as returned by GET /api/v1/user/all. */
export interface User {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: UserRole;
  storeName?: string;
  twoFactorEnabled?: boolean;
  createdAt?: string;
}

/** GET /api/v1/user/all */
export interface UserListResponse {
  success: boolean;
  message?: string;
  data?: {
    users?: User[];
  };
}

/** POST /api/v1/user/create, /update-user and /delete */
export interface UserMutationResponse {
  success: boolean;
  message?: string;
}
