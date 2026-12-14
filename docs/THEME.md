# Admin Theme Guide

The admin follows the **URBIX storefront** design (Figma file "Falak food", page `handoff`).
All styling comes from **`src/app/globals.css`**. Do not hardcode hex colors in components.

## Brand
| Role | Figma variable | Value | Tailwind |
|---|---|---|---|
| Primary | Primary/Rust | `#9E3701` | `bg-primary`, `text-primary`, `bg-rust` |
| Accent | Primary/Amber | `#C46A25` | `bg-amber`, `primary-500` |
| Hairline / highlight | Primary/Sand | `#F2DFCF` | `bg-sand`, `border-border`, `primary-200`, `neutral-200` |
| Canvas | Secondary/Ivory | `#F7F3F0` | `bg-canvas`, `bg-ivory`, `neutral-50` |
| Deep accent | Secondary/Brown | `#753415` | `bg-brown`, `primary-800`, warning text |
| Ink | Secondary/Espresso | `#140A06` | `text-ink`, `bg-espresso`, `neutral-950` |
| Heading font | | Outfit SemiBold | `font-heading`: titles, figures, prices |
| Body font | | DM Sans | `font-body`: body, nav, buttons, forms (optical size axis set to 14, as in Figma) |

`neutral-*` is a warm scale from Ivory (50) through Sand (200) to Espresso (950). `neutral-500` (`#7A665A`) is the muted-text step and keeps 4.9:1 contrast on Ivory.

Fonts are loaded in `src/app/layout.tsx` with `next/font`. Brand images live in `public/brand/`.

## Shape
| Element | Radius | Tailwind |
|---|---|---|
| Buttons, inputs, nav items, badges | pill | `rounded-full` |
| Thumbnails, small boxes | 14px | `rounded-lg` |
| Stat tiles | 20px | `rounded-[20px]` / `.stat-tile` |
| Cards, sidebar | 22px | `rounded-xl` |
| Banners, hero panels | 28px | `rounded-2xl` |

Cards are flat: white, 1px Sand border, no shadow. The header uses `shadow-luxury` (0 4px 16px Espresso/8%); primary CTAs use `shadow-primary`.

## Semantic tokens (switch automatically in dark mode)
`canvas`, `canvas-muted`, `surface`, `surface-sand`, `ink`, `ink-secondary`, `ink-muted`, `ink-faint`, `border`, `hairline`, `ring`, `status-{success|warning|danger|info}[-bg|-border|-soft|-deep]`

For new screens, prefer these: `bg-surface text-ink border-border` work in light and dark mode without needing `dark:` classes.

## Reusable classes
- **Buttons (pill, DM Sans SemiBold):** `btn` + size (`btn-xs|sm|md|lg|icon`) + variant (`btn-primary|secondary|tertiary|outline|outline-ink|ghost|danger`)
- **Cards:** `card`, `card-muted`, `card-sand` (Sand banner), `card-tertiary` (Espresso tile, alias `card-dark`), `card-brand`, `card-hover`, `card-header`, `card-body`, `card-footer`
- **Stats:** `stat-tile`, `stat-value`, `stat-label`
- **Forms (Ivory pill fields, as on the storefront sign-in):** `form-label` (15px SemiBold), `form-input` (a `<textarea>` gets a 14px radius automatically), `form-input-sm` (compact 40px pill for toolbars, filters and table cells), `form-input-error`, `form-hint`, `form-error`, `form-alert` (Rust-tinted error banner)
- **Segmented toggle:** `segmented`, `segmented-item`, `segmented-item-active`
- **Badges (status pills):** `badge` + `badge-primary|secondary|tertiary|neutral|success|warning|danger|info`
- **Type:** `text-display`, `text-h1 … text-h4`, `text-body`, `text-body-sm`, `text-caption`, `text-overline`, and `eyebrow` (uppercase label with a trailing rule, e.g. "ORDER HISTORY ———")
- **Tables:** `table-base`, `table-head`, `table-row`
- **Nav:** `nav-label`, `nav-link`, `nav-link-active`, `nav-dot` (Sand dot that turns Rust on the active item)

React components in `src/components/ui` (Button, Card, Badge, Input, Select, Tabs, PageHeader…) use these classes, so `<Button variant="primary">` and `className="btn btn-primary btn-md"` look identical. `<PageHeader eyebrow="Order history" title="Recent orders" />` renders the storefront section heading. `<Tabs variant="pill">` renders the segmented toggle; the default underline variant matches the storefront category nav.

## In JS (charts, SVG)
Use `var(--color-primary)` etc., or `brand` / `cssVar` / `palette` from `src/tokens`.
