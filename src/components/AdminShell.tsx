'use client';

import React, { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

/**
 * Signed-in app frame: top bar, sidebar and the scrolling main area.
 *
 * Sidebar by width:
 *  - < md (phones):      off-canvas drawer, opened from the menu button in the top bar
 *  - md – lg (tablets):  icon rail
 *  - ≥ lg (desktop):     full sidebar with labels
 */
const AdminShell = ({ children }: { children: ReactNode }) => {
  const [navOpen, setNavOpen] = useState(false);
  const pathname = usePathname();

  // Close the drawer after navigating.
  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  // Close it with Escape, and if the window grows past the phone breakpoint.
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    const mq = window.matchMedia("(min-width: 768px)");
    const onResize = () => {
      if (mq.matches) setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onResize);
    };
  }, [navOpen]);

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-canvas">
      <Navbar onMenuClick={() => setNavOpen(true)} menuOpen={navOpen} />
      <div className="flex-1 flex w-full min-h-0 overflow-hidden">
        <Sidebar mobileOpen={navOpen} onClose={() => setNavOpen(false)} />
        <main className="flex-1 min-w-0 h-full px-4 py-5 sm:p-6 lg:p-8 bg-canvas text-ink overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminShell;
