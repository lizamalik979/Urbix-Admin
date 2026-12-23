'use client';

import React, { useEffect, useState, useCallback, useRef } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useAdminAuth } from "../../context/AdminAuthContext";
import {
  Button,
  Badge,
  Input,
  Select,
  EmptyState,
  ConfirmDialog,
  Drawer,
  PageHeader,
  Pagination,
  Tabs,
} from "../../components/ui";
import type { TabItem } from "../../components/ui/Tabs";
import type { ApiError, ApiPagination } from "../../types";
import type {
  User as UserAccount,
  UserRole,
  UserRoleFilter,
  UserListResponse,
  UserMutationResponse,
} from "../../types/user";
import {
  Search,
  UserPlus,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  Edit2,
  Mail,
  Phone,
  User,
  RefreshCw,
} from "lucide-react";

/** Accounts per page. */
const PAGE_SIZE = 25;

export default function UsersManagement() {
  const { token, backendUrl, adminUser } = useAdminAuth();

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<ApiPagination | null>(null);
  const [roleCounts, setRoleCounts] = useState<Record<UserRoleFilter, number> | null>(null);

  // Search runs on the server; wait for typing to pause
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 350);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // A new search or role tab starts from the first page
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, roleFilter]);

  // Create User Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("user");
  const [newPhone, setNewPhone] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit User Drawer State
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editRole, setEditRole] = useState<UserRole>("user");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [updating, setUpdating] = useState(false);

  // Delete User Confirmation State
  const [userToDelete, setUserToDelete] = useState<UserAccount | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Newer requests win, so a slow response can't replace a newer page
  const requestRef = useRef(0);

  // Fetch one page of users from the backend
  const fetchUsers = useCallback(async () => {
    if (!token) return;
    const requestId = ++requestRef.current;
    try {
      setLoading(true);
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (roleFilter !== "all") params.append("role", roleFilter);
      if (debouncedSearch) params.append("search", debouncedSearch);

      const res = await axios.get<UserListResponse>(`${backendUrl}/api/v1/user/all?${params.toString()}`, {
        headers: { token }
      });
      if (requestId !== requestRef.current) return;

      if (res.data?.success) {
        setUsers(res.data.data?.users || []);
        setPagination(res.data.pagination ?? null);
        setRoleCounts(res.data.data?.counts ?? null);
      } else {
        toast.error(res.data?.message || "Failed to fetch users");
      }
    } catch (err) {
      if (requestId !== requestRef.current) return;
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message || error.message || "Failed to load users"
      );
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [backendUrl, token, roleFilter, debouncedSearch, page]);

  // Deleting the last account on the last page: fall back to the page before it
  useEffect(() => {
    if (pagination?.totalPages && page > pagination.totalPages) setPage(pagination.totalPages);
  }, [pagination, page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Open Edit Drawer
  const openEditDrawer = (user: UserAccount) => {
    setEditingUser(user);
    setEditRole(user.role || "user");
    setEditName(user.name || "");
    setEditPhone(user.phone || "");
    setEditDrawerOpen(true);
  };

  // Submit User Role Elevation / Profile Modification
  const handleUpdateUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingUser) return;

    try {
      setUpdating(true);
      const res = await axios.post<UserMutationResponse>(
        `${backendUrl}/api/v1/user/update-user`,
        {
          userId: editingUser._id,
          role: editRole,
          name: editName,
          phone: editPhone
        },
        { headers: { token } }
      );

      if (res.data?.success) {
        toast.success(`User updated. Role set to '${editRole}' successfully.`);
        setEditDrawerOpen(false);
        setEditingUser(null);
        await fetchUsers();
      } else {
        toast.error(res.data?.message || "Update failed");
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message || error.message || "Failed to update user"
      );
    } finally {
      setUpdating(false);
    }
  };

  // Submit User Creation
  const handleCreateUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setCreating(true);
      const res = await axios.post<UserMutationResponse>(
        `${backendUrl}/api/v1/user/create`,
        {
          name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
          phone: newPhone
        },
        { headers: { token } }
      );

      if (res.data?.success) {
        toast.success(`User ${newName} created successfully as ${newRole}.`);
        setCreateModalOpen(false);
        setNewName("");
        setNewEmail("");
        setNewPassword("");
        setNewRole("user");
        setNewPhone("");
        await fetchUsers();
      } else {
        toast.error(res.data?.message || "Creation failed");
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message || error.message || "Failed to create account"
      );
    } finally {
      setCreating(false);
    }
  };

  // Delete User Confirmation
  const requestDeleteUser = (user: UserAccount) => {
    if (user.role === "admin" && adminUser?.id === user._id) {
      toast.warning("You cannot delete your own active administrator account.");
      return;
    }
    setUserToDelete(user);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;

    try {
      setDeleteLoading(true);
      const res = await axios.post<UserMutationResponse>(
        `${backendUrl}/api/v1/user/delete`,
        { userId: userToDelete._id },
        { headers: { token } }
      );

      if (res.data?.success) {
        toast.success(`User '${userToDelete.name}' removed from platform.`);
        setUserToDelete(null);
        await fetchUsers();
      } else {
        toast.error(res.data?.message || "Deletion failed");
      }
    } catch (err) {
      const error = err as ApiError;
      toast.error(
        error.response?.data?.message || error.message || "Failed to delete user"
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const getRoleBadge = (role?: UserRole) => {
    switch (role) {
      case "admin":
        return <Badge variant="accent">Administrator</Badge>;
      case "user":
      default:
        return <Badge variant="neutral">Client Buyer</Badge>;
    }
  };

  // Counts come from the server and cover every page (they follow the search, not the tab)
  const tabs: TabItem<UserRoleFilter>[] = [
    { id: "all", label: "All accounts", count: roleCounts?.all },
    { id: "user", label: "Buyers", count: roleCounts?.user },
    { id: "admin", label: "Admins", count: roleCounts?.admin },
  ];

  return (
    <div className="w-full max-w-full min-w-0 space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Client &amp; Admin Access"
        subtitle="Centralized directory of client patrons and executive administrators."
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Users & Roles" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchUsers}
              disabled={loading}
              icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCreateModalOpen(true)}
              icon={<UserPlus className="w-3.5 h-3.5" />}
            >
              Provision Account
            </Button>
          </div>
        }
      />

      {/* Filter and Search Bar with Tabs */}
      <div className="card p-4 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Role Filter Tabs */}
          <Tabs
            tabs={tabs}
            activeTab={roleFilter}
            onChange={(tabId) => setRoleFilter(tabId)}
            variant="pill"
            className="self-start md:self-auto md:shrink-0"
          />

          {/* Search Box */}
          <div className="relative w-full md:w-72 md:min-w-0">
            <Search className="w-4 h-4 text-ink-faint absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-input form-input-sm pl-10"
            />
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="card w-full overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-base table-stack md:whitespace-nowrap border-collapse">
            <thead className="table-head">
              <tr>
                <th className="py-3 px-4">Name &amp; account ID</th>
                <th className="py-3 px-4">Email &amp; contact</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">2FA security</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-surface text-xs sm:text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-xs text-ink-muted">
                    <div className="inline-block animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mb-2" />
                    <p>Loading accounts directory...</p>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center">
                    <EmptyState
                      title="No accounts found"
                      description="No user profiles match the selected role filter or search criteria."
                    />
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr
                    key={user._id}
                    className="table-row"
                  >
                    {/* Name */}
                    <td className="py-3.5 px-4 md:whitespace-normal md:min-w-40" data-stack="title">
                      <div className="min-w-0">
                        <p className="font-semibold text-ink text-sm break-words">
                          {user.name}
                        </p>
                        <p className="text-[11px] font-mono text-ink-muted mt-0.5">
                          ID: #{user._id?.slice(-6).toUpperCase()}
                        </p>
                      </div>
                    </td>

                    {/* Email */}
                    <td className="py-3.5 px-4 md:whitespace-normal" data-label="Email & contact" data-stack="full">
                      <div className="min-w-0">
                        <p className="font-mono text-xs text-ink break-all md:break-normal">
                          {user.email}
                        </p>
                        {user.phone && (
                          <p className="text-[11px] text-ink-muted mt-0.5">
                            {user.phone}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Role */}
                    <td className="py-3.5 px-4" data-label="Role">
                      {getRoleBadge(user.role)}
                    </td>

                    {/* 2FA Status */}
                    <td className="py-3.5 px-4" data-label="2FA security">
                      {user.twoFactorEnabled ? (
                        <span className="badge badge-success">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="badge badge-neutral">
                          <ShieldAlert className="w-3.5 h-3.5 text-ink-faint" />
                          <span>Disabled</span>
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right" data-stack="actions">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(user)}
                          className="btn btn-ghost btn-icon p-1.5"
                          title="Edit role & permissions"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => requestDeleteUser(user)}
                          className="btn btn-ghost btn-icon p-1.5 hover:text-status-danger hover:bg-status-danger-bg dark:hover:text-status-danger-soft dark:hover:bg-status-danger-deep"
                          title="Delete account"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {(pagination?.totalPages ?? 1) > 1 && (
          <div className="px-4 border-t border-border">
            <Pagination pagination={pagination} onPageChange={setPage} loading={loading} />
          </div>
        )}
      </div>

      {/* EDIT ROLE SLIDE-OUT DRAWER */}
      <Drawer
        isOpen={editDrawerOpen}
        onClose={() => {
          setEditDrawerOpen(false);
          setEditingUser(null);
        }}
        title="Modify Account Role"
        subtitle={editingUser?.email || "Configure privileges"}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-user-form"
              variant="primary"
              size="sm"
              disabled={updating}
              loading={updating}
            >
              Save Changes
            </Button>
          </>
        }
      >
        <form id="edit-user-form" onSubmit={handleUpdateUser} className="space-y-4">
          <div className="card p-4 space-y-2">
            <label className="form-label block">
              Assigned Authority Role
            </label>
            <select
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as UserRole)}
              className="form-input font-medium cursor-pointer"
            >
              <option value="user">Buyer (Client Patron)</option>
              <option value="admin">Administrator (Superuser Access)</option>
            </select>
            <p className="form-hint leading-relaxed">
              Granting &lsquo;admin&rsquo; gives platform-wide control over catalog, transactions, and store operations.
            </p>
          </div>

          <div>
            <label className="form-label block mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="form-input"
              required
            />
          </div>

          <div>
            <label className="form-label block mb-1.5">
              Contact Phone
            </label>
            <input
              type="text"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder="+1 555-0199"
              className="form-input"
            />
          </div>
        </form>
      </Drawer>

      {/* PROVISION USER MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-espresso/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface text-ink border border-border rounded-xl shadow-luxury-xl max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6 space-y-5 animate-fadeIn">
            <div className="flex justify-between items-center gap-3 pb-4 border-b border-border">
              <div className="min-w-0">
                <h3 className="text-h3">
                  Provision Platform Account
                </h3>
                <p className="text-body-sm mt-0.5">
                  Create credentialed user with defined role
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="btn btn-ghost btn-icon w-10 shrink-0 text-xl leading-none"
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
              <div>
                <label className="form-label block mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Eleanor Vance"
                  className="form-input"
                  required
                />
              </div>

              <div>
                <label className="form-label block mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="eleanor@atelier.com"
                  className="form-input"
                  required
                />
              </div>

              <div>
                <label className="form-label block mb-1.5">
                  Initial Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="form-input"
                  required
                />
              </div>

              <div>
                <label className="form-label block mb-1.5">
                  System Role
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="form-input cursor-pointer"
                >
                  <option value="user">Buyer (Client Customer)</option>
                  <option value="admin">Administrator (Superuser)</option>
                </select>
              </div>

              <div className="pt-4 border-t border-border flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCreateModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={creating}
                  loading={creating}
                >
                  Create Account
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(userToDelete)}
        onClose={() => setUserToDelete(null)}
        onConfirm={confirmDeleteUser}
        title="Delete User Account"
        description={`Are you sure you want to permanently delete user '${userToDelete?.name}' (${userToDelete?.email})? All platform access and authentication sessions will be immediately revoked.`}
        confirmLabel="Delete Account"
        variant="danger"
        isLoading={deleteLoading}
      />
    </div>
  );
}
