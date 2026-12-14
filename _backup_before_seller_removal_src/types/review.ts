import type { ApiPagination } from './index';

/** Moderation status of a review. */
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

/** Status tab on the moderation page ('all' = no filter). */
export type ReviewStatusFilter = 'all' | ReviewStatus;

/** Client-side sort options on the moderation page. */
export type ReviewSortOption = 'newest' | 'oldest' | 'rating-high' | 'rating-low';

/** Image as stored on a product: a URL or an object carrying `src`. */
export type ReviewProductImage = string | { src?: string; [key: string]: unknown };

/** Product fields populated on a review (`productId`). */
export interface ReviewProductRef {
  _id?: string;
  name?: string;
  image?: ReviewProductImage | ReviewProductImage[];
  category?: string;
  storeName?: string;
}

/** User fields populated on a review (`userId`). */
export interface ReviewUserRef {
  _id?: string;
  name?: string;
  email?: string;
}

/** A customer review as returned by the admin moderation list. */
export interface Review {
  _id: string;
  productId?: ReviewProductRef | null;
  userId?: ReviewUserRef | null;
  userName?: string;
  rating: number;
  title?: string;
  comment?: string;
  status?: ReviewStatus;
  isApproved?: boolean;
  verifiedPurchase?: boolean;
  approvedAt?: string | null;
  createdAt: string;
}

/** Per-status counts for the moderation tabs. */
export interface ReviewCounts {
  all: number;
  pending: number;
  approved: number;
  rejected: number;
}

/** GET /api/v1/review/admin/list */
export interface ReviewListResponse {
  success: boolean;
  message?: string;
  data?: {
    reviews?: Review[];
    counts?: ReviewCounts;
  };
  pagination?: ApiPagination;
}

/** POST /api/v1/review/admin/update-status and /api/v1/review/delete */
export interface ReviewMutationResponse {
  success: boolean;
  message?: string;
}
