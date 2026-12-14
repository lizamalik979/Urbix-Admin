/**
 * URBIX Admin — Design Tokens (JS mirror of src/app/globals.css)
 *
 * globals.css is the source of truth for styling. Use this file only where
 * you need a raw value in JavaScript (charts, canvas, emails, inline SVG).
 * Prefer `var(--color-primary)` etc. so dark mode keeps working.
 */

/** Storefront brand colors, named as in the Figma variables. */
export const brand = {
  rust: '#9E3701',     // Primary/Rust
  amber: '#C46A25',    // Primary/Amber
  sand: '#F2DFCF',     // Primary/Sand
  ivory: '#F7F3F0',    // Secondary/Ivory
  brown: '#753415',    // Secondary/Brown
  espresso: '#140A06', // Secondary/Espresso
};

export const palette = {
  primary: {
    50: '#FBF5F0', 100: '#F7EADF', 200: '#F2DFCF', 300: '#E7BE9C', 400: '#D9935C',
    500: '#C46A25', 600: '#9E3701', 700: '#842C00', 800: '#753415', 900: '#4F1B05', 950: '#2E0C02',
    DEFAULT: '#9E3701',
  },
  neutral: {
    50: '#F7F3F0', 100: '#F4EAE2', 200: '#F2DFCF', 300: '#E3CDBB', 400: '#A8927F',
    500: '#7A665A', 600: '#5E4C42', 700: '#4D3F37', 800: '#352A24', 850: '#2A1F1A',
    900: '#1F1510', 950: '#140A06', 975: '#0D0604',
  },
  secondary: { DEFAULT: '#FFFFFF' }, // white
  tertiary: { DEFAULT: '#140A06' },  // Espresso
};

export const colors = {
  primary: palette.primary.DEFAULT,
  secondary: palette.secondary.DEFAULT,
  tertiary: palette.tertiary.DEFAULT,
  status: {
    success: '#0C831F', successBg: '#E7F3E9', successBorder: '#BFE0C5',
    warning: '#753415', warningBg: '#F7EAE1', warningBorder: '#EBCFB6',
    danger: '#A8261F', dangerBg: '#FBEBEA', dangerBorder: '#F0C7C4',
    info: '#2A4B6B', infoBg: '#EBF2F8', infoBorder: '#BFD3E6',
  },
};

/** CSS variable references — theme-aware, use these in inline styles / SVG. */
export const cssVar = {
  primary: 'var(--color-primary)',
  secondary: 'var(--color-secondary)',
  tertiary: 'var(--color-tertiary)',
  ink: 'var(--color-ink)',
  inkMuted: 'var(--color-ink-muted)',
  canvas: 'var(--color-canvas)',
  surface: 'var(--color-surface)',
  border: 'var(--color-border)',
};

export const typography = {
  fonts: {
    primary: "'Outfit', ui-sans-serif, system-ui, sans-serif",   // headings, figures, prices
    secondary: "'DM Sans', ui-sans-serif, system-ui, sans-serif", // body, nav, buttons, forms
  },
  // Reusable classes defined in globals.css
  classes: {
    display: 'text-display',
    h1: 'text-h1',
    h2: 'text-h2',
    h3: 'text-h3',
    h4: 'text-h4',
    body: 'text-body',
    bodySm: 'text-body-sm',
    caption: 'text-caption',
    overline: 'text-overline',
  },
};

export const motion = {
  easing: {
    luxury: 'cubic-bezier(0.16, 1, 0.3, 1)',
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
  },
  duration: { micro: '150ms', ui: '250ms', page: '350ms', reveal: '800ms' },
};

const tokens = { brand, palette, colors, cssVar, typography, motion };

export default tokens;
