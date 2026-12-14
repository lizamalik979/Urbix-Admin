'use client';

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAdminAuth } from "../context/AdminAuthContext";
import { CommandPalette } from "./ui";
import { Search, ExternalLink, Command, Menu } from "lucide-react";

/** Initials for the avatar, e.g. "Priya Sharma" -> "PS". */
const initialsOf = (name?: string, email?: string): string => {
  const source = (name || email || "Admin").trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || "A") + (parts[1]?.[0] || "")).toUpperCase();
};

/**
 * Admin top bar, styled after the storefront header: white with a Sand hairline,
 * the URBIX logo, and a pill search field ending in a Rust search button.
 */
interface NavbarProps {
  /** Opens the phone navigation drawer. */
  onMenuClick?: () => void;
  menuOpen?: boolean;
}

const Navbar = ({ onMenuClick, menuOpen = false }: NavbarProps) => {
  const { adminUser } = useAdminAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);

  const storeUrl = process.env.NEXT_PUBLIC_STORE_URL || "http://localhost:5173";

  // Register Cmd+K / Ctrl+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <header className="h-16 sm:h-[76px] shrink-0 sticky top-0 z-30 flex items-center gap-2 sm:gap-8 px-3 sm:px-6 lg:px-8 bg-surface border-b border-border shadow-luxury select-none transition-colors">
        {/* Menu (phones: opens the sidebar drawer) */}
        <button
          type="button"
          onClick={onMenuClick}
          className="md:hidden btn btn-ghost btn-icon -ml-1"
          aria-label="Open menu"
          aria-controls="admin-sidebar"
          aria-expanded={menuOpen}
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Brand */}
        <Link href="/dashboard" className="flex items-center gap-3 shrink-0 focus-ring rounded-lg" aria-label="URBIX admin home">
          <span className="flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/urbix-logo.svg" alt="URBIX" width={46} height={45.5} className="block w-9 h-auto sm:w-[46px]" />
          </span>
          <span className="badge badge-primary hidden sm:inline-flex">Admin</span>
        </Link>

        {/* Search (opens the command palette) */}
        <div className="flex-1 max-w-2xl hidden md:block">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full h-12 flex items-center justify-between pl-5 pr-1.5 bg-surface border border-border rounded-full hover:border-border-subtle transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-ink-muted truncate">Search orders, products, pages…</span>
            <span className="flex items-center gap-2 shrink-0">
              <kbd className="hidden lg:inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-medium text-ink-muted bg-canvas rounded-full border border-border">
                <Command className="w-3 h-3" /> K
              </kbd>
              <span className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                <Search className="w-[18px] h-[18px]" />
              </span>
            </span>
          </button>
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-2 sm:gap-4 ml-auto">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="md:hidden btn btn-ghost btn-icon"
            aria-label="Search"
          >
            <Search className="w-5 h-5" />
          </button>

          <a href={storeUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline-ink btn-sm hidden sm:inline-flex">
            Storefront
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {adminUser && (
            <Link href="/security" className="flex items-center gap-3 rounded-full focus-ring" title="Profile & security">
              <span className="w-10 h-10 rounded-full bg-primary text-primary-foreground border-2 border-surface shadow-luxury-sm flex items-center justify-center font-heading font-semibold text-sm">
                {initialsOf(adminUser.name, adminUser.email)}
              </span>
              <span className="hidden lg:flex flex-col leading-tight">
                <span className="text-[15px] font-semibold text-ink">{adminUser.name || "Administrator"}</span>
                <span className="text-xs text-ink-muted">{adminUser.email}</span>
              </span>
            </Link>
          )}
        </div>
      </header>

      <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
};

export default Navbar;
