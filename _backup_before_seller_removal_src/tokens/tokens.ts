/**
 * Forever Admin — Design Tokens (JS mirror of src/app/globals.css)
 *
 * globals.css is the source of truth for styling. Use this file only where
 * you need a raw value in JavaScript (charts, canvas, emails, inline SVG).
 * Prefer `var(--color-primary)` etc. so dark mode keeps working.
 */

export const palette = {
  primary: {
    50: '#FFF4F0', 100: '#FFE5DB', 200: '#FECCBA', 300: '#FDA98A', 400: '#EF7749',
    500: '#D44F0C', 600: '#9E3701', 700: '#842C00', 800: '#672304', 900: '#4F1B05', 950: '#2E0C02',
    DEFAULT: '#9E3701',
  },
  neutral: {
    50: '#FDF9F8', 100: '#F7F1EF', 200: '#EAE2DE', 300: '#DBD2CE', 400: '#AFA6A2',
    500: '#837A75', 600: '#655B57', 700: '#4F4541', 800: '#382E2A', 850: '#2D231E',
    900: '#231915', 950: '#140A06', 975: '#0D0604',
  },
  secondary: { DEFAULT: '#FFFFFF' }, // white
  tertiary: { DEFAULT: '#140A06' },  // black (warm)
};

export const colors = {
  primary: palette.primary.DEFAULT,
  secondary: palette.secondary.DEFAULT,
  tertiary: palette.tertiary.DEFAULT,
  status: {
    success: '#2E5A36', successBg: '#EBF3EC', successBorder: '#C2D9C6',
    warning: '#8C581E', warningBg: '#FAF2E6', warningBorder: '#EAD7BA',
    danger: '#8E2824', dangerBg: '#FAECEB', dangerBorder: '#E8C4C2',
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
    primary: "'Outfit', ui-sans-serif, system-ui, sans-serif",   // headings, nav, buttons
    secondary: "'DM Sans', ui-sans-serif, system-ui, sans-serif", // body, tables, forms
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

const tokens = { palette, colors, cssVar, typography, motion };

export default tokens;
