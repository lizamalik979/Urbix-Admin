'use client';

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAdminAuth } from "../context/AdminAuthContext";
import { useTheme } from "../context/ThemeContext";
import { Button, Badge, CommandPalette } from "./ui";
import {
  Search,
  Sun,
  Moon,
  ShieldCheck,
  ExternalLink,
  LogOut,
  Command,
} from "lucide-react";

const Navbar = () => {
  const { logout, adminUser } = useAdminAuth();
  const { theme, toggleTheme, mounted } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);

  const storeUrl =
    process.env.NEXT_PUBLIC_STORE_URL ||
    "http://localhost:5173";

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
      <header className="h-[64px] shrink-0 sticky top-0 z-30 flex items-center justify-between px-4 sm:px-6 lg:px-8 bg-neutral-50/90 dark:bg-neutral-950/90 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-850 select-none transition-colors">
        {/* Brand & Workspace Identity */}
        <div className="flex items-center gap-3 sm:gap-4">
          <Link href="/dashboard" className="flex flex-col items-start focus:outline-none group">
            <span className="font-serif text-lg sm:text-xl tracking-[0.2em] font-medium text-neutral-950 dark:text-neutral-50 uppercase group-hover:text-primary transition-colors">
              Vellora
            </span>
            <span className="text-[9px] tracking-[0.3em] text-neutral-500 dark:text-neutral-400 uppercase -mt-0.5 font-sans font-medium">
              Mission Control
            </span>
          </Link>

          <Badge variant="accent" size="sm" className="hidden sm:inline-flex">
            {adminUser?.role === "seller" ? "Seller Desk" : "Admin Director"}
          </Badge>
        </div>

        {/* Global Search Bar (Quick Action Command Trigger) */}
        <div className="flex-1 max-w-md mx-4 hidden md:block">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between px-3.5 py-1.5 text-xs text-neutral-500 dark:text-neutral-400 bg-white dark:bg-neutral-975 border border-neutral-200 dark:border-neutral-850 rounded-lg hover:border-primary dark:hover:border-primary transition-all cursor-pointer shadow-2xs text-left"
          >
            <div className="flex items-center gap-2.5">
              <Search className="w-3.5 h-3.5 text-primary" />
              <span>Search orders, catalog, pages...</span>
            </div>
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-medium text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-900 rounded border border-neutral-200 dark:border-neutral-800">
              <Command className="w-2.5 h-2.5" /> K
            </kbd>
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mobile search trigger */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="md:hidden p-2 text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-50 rounded-lg transition-colors cursor-pointer"
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Theme Toggle Button */}
          {mounted && (
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-50 hover:bg-neutral-100 dark:hover:bg-neutral-850 rounded-lg transition-colors cursor-pointer"
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-primary" />
              ) : (
                <Moon className="w-4 h-4 text-neutral-500" />
              )}
            </button>
          )}

          {/* User profile details */}
          {adminUser && (
            <div className="hidden lg:flex flex-col text-right pr-1">
              <span className="text-xs font-medium text-neutral-950 dark:text-neutral-50 leading-tight">
                {adminUser.storeName || adminUser.name || "Administrator"}
              </span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {adminUser.email}
              </span>
            </div>
          )}

          {/* 2FA Security */}
          <Link href="/security">
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              icon={<ShieldCheck className="w-3.5 h-3.5 text-primary" />}
            >
              2FA Security
            </Button>
          </Link>

          {/* Storefront Link */}
          <a href={storeUrl} target="_blank" rel="noopener noreferrer">
            <Button
              variant="outline"
              size="sm"
              iconRight={<ExternalLink className="w-3 h-3 ml-1" />}
            >
              Storefront
            </Button>
          </a>

          {/* Sign Out */}
          <Button
            variant="ghost"
            size="sm"
            onClick={logout}
            icon={<LogOut className="w-3.5 h-3.5" />}
            className="text-neutral-500 dark:text-neutral-400 hover:text-status-danger dark:hover:text-status-danger-bg"
          >
            <span className="hidden sm:inline">Sign Out</span>
          </Button>
        </div>
      </header>

      {/* Global Command Palette */}
      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </>
  );
};

export default Navbar;
