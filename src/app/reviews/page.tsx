'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import Link from 'next/link';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Button, Badge, EmptyState, ConfirmDialog, PageHeader, Tabs, Pagination } from '../../components/ui';
import type { TabItem } from '../../components/ui/Tabs';
import type { ApiError, ApiPagination } from '../../types';
import type {
  Review,
  ReviewCounts,
  ReviewStatus,
  ReviewStatusFilter,
  ReviewSortOption,
  ReviewListResponse,
  ReviewProductImage,
  ReviewMutationResponse,
} from '../../types/review';
import {
  Star,
  CheckCircle2,
  XCircle,
  Trash2,
  RefreshCw,
  Search,
  Package,
  MessageSquare,
  Sparkles,
} from 'lucide-react';

export default function ReviewsModerationPage() {
  const { backendUrl, token, adminUser } = useAdminAuth();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [counts, setCounts] = useState<ReviewCounts>({ all: 0, pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>('all'); // 'all', 'pending', 'approved', 'rejected'
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<ReviewSortOption>('newest');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<ApiPagination | null>(null);

  // Search runs on the server; wait for typing to pause
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, debouncedSearch]);

  // Delete confirmation modal state
  const [reviewToDelete, setReviewToDelete] = useState<Review | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Fetch reviews for moderation from backend
  const fetchReviews = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get<ReviewListResponse>(`${backendUrl}/api/v1/review/admin/list`, {
        headers: token ? { token } : {},
        params: {
          status: statusFilter,
          search: debouncedSearch,
          page,
          limit: 20
        }
      });

      if (res.data.success && res.data.data) {
        setReviews(res.data.data.reviews || []);
        setPagination(res.data.pagination || null);
        if (res.data.data.counts) {
          setCounts(res.data.data.counts);
        }
      } else {
        toast.error(res.data.message || 'Failed to fetch reviews');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || 'Could not load reviews');
    } finally {
      setLoading(false);
    }
  }, [backendUrl, token, statusFilter, debouncedSearch, page]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  // Handle status update (Approve / Reject) with undo toast
  const handleUpdateStatus = async (
    reviewId: string,
    newStatus: ReviewStatus,
    previousStatus?: ReviewStatus
  ): Promise<void> => {
    try {
      setActionLoadingId(reviewId);
      const res = await axios.post<ReviewMutationResponse>(
        `${backendUrl}/api/v1/review/admin/update-status`,
        { reviewId, status: newStatus },
        { headers: token ? { token } : {} }
      );

      if (res.data.success) {
        if (newStatus === 'approved') {
          toast.success(
            <div>
              <span>Review approved &amp; published. </span>
              <button
                type="button"
                onClick={() => handleUpdateStatus(reviewId, previousStatus || 'pending')}
                className="underline font-semibold ml-1 cursor-pointer"
              >
                Undo
              </button>
            </div>
          );
        } else {
          toast.info(
            <div>
              <span>Review marked as rejected. </span>
              <button
                type="button"
                onClick={() => handleUpdateStatus(reviewId, previousStatus || 'pending')}
                className="underline font-semibold ml-1 cursor-pointer"
              >
                Undo
              </button>
            </div>
          );
        }
        await fetchReviews();
      } else {
        toast.error(res.data.message || 'Status update failed');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || 'Failed to update review status');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handle review deletion confirmation
  const confirmDeleteReview = async () => {
    if (!reviewToDelete) return;

    try {
      setDeleteLoading(true);
      const res = await axios.post<ReviewMutationResponse>(
        `${backendUrl}/api/v1/review/delete`,
        { reviewId: reviewToDelete._id },
        { headers: token ? { token } : {} }
      );

      if (res.data.success) {
        toast.success('Review permanently deleted.');
        setReviewToDelete(null);
        await fetchReviews();
      } else {
        toast.error(res.data.message || 'Deletion failed');
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(error.response?.data?.message || error.message || 'Failed to delete review');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Client-side sorting
  const sortedReviews = useMemo(() => {
    const list = [...reviews];
    if (sortBy === 'newest') {
      return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sortBy === 'oldest') {
      return list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    } else if (sortBy === 'rating-high') {
      return list.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === 'rating-low') {
      return list.sort((a, b) => a.rating - b.rating);
    }
    return list;
  }, [reviews, sortBy]);

  const tabs: TabItem<ReviewStatusFilter>[] = [
    { id: 'all', label: 'All reviews', count: counts.all },
    { id: 'pending', label: 'Pending', count: counts.pending },
    { id: 'approved', label: 'Approved', count: counts.approved },
    { id: 'rejected', label: 'Rejected', count: counts.rejected },
  ];

  return (
    <div className="w-full max-w-full min-w-0 space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Customer Reviews Moderation"
        subtitle="Curate customer evaluations, verify purchase authenticity, and approve feedback for the public storefront."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Catalog", href: "/list" },
          { label: "Reviews" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchReviews}
            disabled={loading}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
          >
            Refresh
          </Button>
        }
      />

      {/* Controls Bar: Tabs & Search */}
      <div className="card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Status Tabs */}
          <Tabs
            tabs={tabs}
            activeTab={statusFilter}
            onChange={(tabId) => setStatusFilter(tabId)}
            variant="pill"
          />

          {/* Search & Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search reviewer, product, comment..."
                className="form-input form-input-sm pl-10"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ReviewSortOption)}
              className="form-input form-input-sm sm:w-auto cursor-pointer"
            >
              <option value="newest">Sort: Newest first</option>
              <option value="oldest">Sort: Oldest first</option>
              <option value="rating-high">Sort: Highest rating</option>
              <option value="rating-low">Sort: Lowest rating</option>
            </select>
          </div>
        </div>
      </div>

      {/* Review Cards Feed */}
      {loading && reviews.length === 0 ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin rounded-full h-7 w-7 border-2 border-primary border-t-transparent"></div>
          <p className="text-sm text-ink-muted mt-2">Retrieving testimonial archive...</p>
        </div>
      ) : sortedReviews.length === 0 ? (
        <div className="card p-12 text-center">
          <EmptyState
            title="No client reviews found"
            description={
              statusFilter === 'pending'
                ? 'All pending reviews have been moderated and published.'
                : 'No reviews match the selected filter or search terms.'
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {sortedReviews.map((rev) => {
            const product = rev.productId;
            // TS can't narrow the `&&` false branch: it is never an array at runtime
            const rawImg = (product?.image && Array.isArray(product.image) ? product.image[0] : product?.image) as ReviewProductImage | undefined;
            const imgSrc = typeof rawImg === 'object' && rawImg?.src ? rawImg.src : rawImg;
            const isPending = rev.status === 'pending';
            const isApproved = rev.status === 'approved' || rev.isApproved;
            const isRejected = rev.status === 'rejected';

            return (
              <div
                key={rev._id}
                className={`card p-4 sm:p-5 transition-colors ${
                  isPending
                    ? 'border-primary/50'
                    : isRejected
                    ? 'border-status-danger/30'
                    : 'hover:border-border-subtle'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
                  {/* Left: Product & Review Details */}
                  <div className="flex-1 min-w-0 space-y-3">
                    {/* Product Header */}
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-16 rounded-lg bg-canvas border border-border overflow-hidden shrink-0 flex items-center justify-center p-1">
                        {imgSrc ? (
                          <img
                            // An image object without `src` falls through as-is (pre-existing behaviour)
                            src={imgSrc as string}
                            alt={product?.name || 'Product'}
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <Package className="w-6 h-6 text-ink-faint" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <h3 className="font-heading text-lg font-semibold text-ink hover:text-primary transition-colors break-words">
                          <Link href="/list">{product?.name || 'Signature Item'}</Link>
                        </h3>
                        <p className="text-sm text-ink-muted mt-0.5">
                          Classification: {product?.category || 'Ready-to-Wear'}
                        </p>
                      </div>
                    </div>

                    {/* Reviewer Meta Header */}
                    <div className="flex items-center gap-3 flex-wrap pt-1 text-sm">
                      <span className="font-semibold text-ink break-words min-w-0">{rev.userName}</span>
                      {rev.userId?.email && (
                        <span className="text-[13px] text-ink-muted font-mono break-all min-w-0">({rev.userId.email})</span>
                      )}
                      {rev.verifiedPurchase && (
                        <Badge variant="success">
                          Verified Buyer
                        </Badge>
                      )}

                      {/* Rating Stars */}
                      <div className="flex items-center gap-0.5 text-amber text-sm">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < (rev.rating || 5)
                                ? 'fill-amber text-amber'
                                : 'text-border-subtle'
                            }`}
                          />
                        ))}
                        <span className="text-ink-muted ml-1 text-[13px]">({rev.rating}/5)</span>
                      </div>

                      {/* Status Badge */}
                      {isPending ? (
                        <Badge variant="warning" dot>Pending</Badge>
                      ) : isApproved ? (
                        <Badge variant="success" dot>Published</Badge>
                      ) : (
                        <Badge variant="danger" dot>Rejected</Badge>
                      )}
                    </div>

                    {/* Review Comment Card */}
                    <div className="bg-canvas border border-border rounded-lg p-4 sm:p-5 space-y-1.5">
                      {rev.title && (
                        <h4 className="text-base font-semibold text-ink font-heading">&quot;{rev.title}&quot;</h4>
                      )}
                      <p className="text-[15px] text-ink-secondary leading-relaxed whitespace-pre-line break-words">
                        {rev.comment}
                      </p>
                      <p className="text-xs text-ink-muted pt-1.5">
                        Submitted: {new Date(rev.createdAt).toLocaleString()}
                        {rev.approvedAt && ` • Moderated: ${new Date(rev.approvedAt).toLocaleDateString()}`}
                      </p>
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex flex-wrap md:flex-col md:flex-nowrap items-center md:items-end justify-end gap-2 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-border">
                    {!isApproved && (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={actionLoadingId === rev._id}
                        onClick={() => handleUpdateStatus(rev._id, 'approved', rev.status)}
                        icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                      >
                        Approve
                      </Button>
                    )}

                    {!isRejected && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={actionLoadingId === rev._id}
                        onClick={() => handleUpdateStatus(rev._id, 'rejected', rev.status)}
                        icon={<XCircle className="w-3.5 h-3.5 text-status-danger" />}
                      >
                        Reject
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={actionLoadingId === rev._id}
                      onClick={() => setReviewToDelete(rev)}
                      aria-label="Delete review"
                      title="Delete review"
                      className="text-ink-muted hover:text-status-danger hover:bg-status-danger-bg dark:hover:bg-status-danger-deep"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
          <Pagination pagination={pagination} onPageChange={setPage} loading={loading} />
        </div>
      )}

      {/* Delete Review Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(reviewToDelete)}
        onClose={() => setReviewToDelete(null)}
        onConfirm={confirmDeleteReview}
        title="Delete Customer Review"
        description={`Are you sure you want to permanently delete review by '${reviewToDelete?.userName}'? This will completely remove it from the product testimonials.`}
        confirmLabel="Delete Review"
        variant="danger"
        isLoading={deleteLoading}
      />
    </div>
  );
}
