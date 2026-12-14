'use client';

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAdminAuth } from "../context/AdminAuthContext";
import {
  LayoutDashboard,
  PackagePlus,
  Package,
  FolderTree,
  Star,
  ShoppingBag,
  CreditCard,
  Users,
  ShieldCheck,
  Store,
  LogOut,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  isActive: boolean;
  icon: LucideIcon;
}

interface NavSection {
  group: string;
  items: NavItem[];
}

interface SidebarProps {
  /** Phones only: whether the off-canvas drawer is open. */
  mobileOpen?: boolean;
  onClose?: () => void;
}

/**
 * Admin sidebar, styled after the storefront "My account" sidebar:
 * a white panel with a Sand hairline, pill nav items, and a dot indicator
 * that turns Rust on the active item.
 *
 * Phones (< md): an off-canvas drawer with full labels. Tablets (md – lg): an icon rail.
 * Desktop (≥ lg): the full sidebar.
 */
const Sidebar = ({ mobileOpen = false, onClose }: SidebarProps) => {
  const pathname = usePathname();
  const { adminUser, logout } = useAdminAuth();

  const navItems: NavSection[] = [
    {
      group: "Overview",
      items: [
        {
          label: "Dashboard",
          href: "/dashboard",
          isActive: pathname === "/" || pathname === "/dashboard",
          icon: LayoutDashboard,
        },
      ],
    },
    {
      group: "Catalog",
      items: [
        { label: "Add product", href: "/add", isActive: pathname === "/add", icon: PackagePlus },
        { label: "Products", href: "/list", isActive: pathname === "/list" || pathname.startsWith("/list/"), icon: Package },
        { label: "Categories", href: "/categories", isActive: pathname === "/categories", icon: FolderTree },
        { label: "Reviews", href: "/reviews", isActive: pathname === "/reviews", icon: Star },
        { label: "Shop content", href: "/shop-content", isActive: pathname === "/shop-content", icon: Store },
      ],
    },
    {
      group: "Sales",
      items: [
        { label: "Orders", href: "/orders", isActive: pathname === "/orders", icon: ShoppingBag },
        {
          label: "Transactions",
          href: "/transactions",
          isActive: pathname === "/transactions" || pathname === "/admin/transactions",
          icon: CreditCard,
        },
      ],
    },
    {
      group: "Administration",
      items: [
        ...(adminUser?.role === "admin"
          ? [{ label: "Users & roles", href: "/users", isActive: pathname === "/users", icon: Users }]
          : []),
        { label: "Profile & security", href: "/security", isActive: pathname === "/security", icon: ShieldCheck },
      ],
    },
  ];

  return (
    <>
      {/* Phone drawer backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-espresso/40 backdrop-blur-[2px] md:hidden transition-opacity duration-200 ${
          mobileOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />

      <aside
        id="admin-sidebar"
        className={`select-none shrink-0
          fixed inset-y-0 left-0 z-50 w-[min(18rem,85vw)] p-3 transition-[transform,visibility] duration-250 ease-luxury
          ${mobileOpen ? "translate-x-0" : "-translate-x-full invisible"}
          md:visible md:static md:z-auto md:w-auto md:h-full md:translate-x-0 md:p-4 md:pr-0`}
      >
        <div className="h-full w-full md:w-[60px] lg:w-64 flex flex-col bg-admin-sidebar border border-admin-sidebar-border rounded-xl p-4 md:p-2 lg:p-4 overflow-y-auto scrollbar-none shadow-luxury-xl md:shadow-none transition-all">
          {/* Drawer header (phones only) */}
          <div className="flex items-center justify-between mb-3 md:hidden">
            <span className="badge badge-primary">Admin</span>
            <button type="button" onClick={onClose} className="btn btn-ghost btn-icon" aria-label="Close menu">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-4" aria-label="Sidebar navigation">
            {navItems.map((section) => (
              <div key={section.group} className="space-y-1">
                <p className="nav-label block md:hidden lg:block pl-4 pt-1.5 pb-1.5">{section.group}</p>

                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={item.isActive ? "page" : undefined}
                      className={`nav-link justify-start px-4 md:justify-center md:px-0 lg:justify-start lg:px-4 ${item.isActive ? "nav-link-active" : ""}`}
                    >
                      <span className="nav-dot hidden lg:block" />
                      <Icon className="w-[18px] h-[18px] shrink-0 lg:hidden" />
                      <span className="inline md:hidden lg:inline truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="mt-4 pt-1 border-t border-admin-sidebar-border">
            <button
              type="button"
              onClick={logout}
              title="Log out"
              className="w-full flex items-center justify-start md:justify-center lg:justify-start gap-3 pl-4 md:pl-0 lg:pl-4 py-3.5 font-body text-[15px] font-semibold text-primary dark:text-primary-300 hover:opacity-80 transition-opacity cursor-pointer"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span className="inline md:hidden lg:inline">Log out</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
