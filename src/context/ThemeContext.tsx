'use client';

import React, { createContext, useContext, useEffect, type ReactNode } from 'react';

/**
 * URBIX Admin uses a single white (light) theme.
 * Dark mode is disabled: the OS "prefers dark" setting and any previously
 * stored choice are ignored, and the `dark` class is never applied.
 */
export type Theme = 'light';

interface ThemeContextValue {
  theme: Theme;
  mounted: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({ theme: 'light', mounted: false });

const LEGACY_THEME_KEYS = ['vellora_admin_theme', 'urbix_admin_theme'];

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try {
      LEGACY_THEME_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
      // Ignore localStorage errors in sandboxes
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ theme: 'light', mounted: true }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
