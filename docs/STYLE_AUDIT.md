# Style Audit: Forever Admin

**Date:** 2026-12-07 · **Scope:** every `.jsx` file under `src/` (49 files, ~14,000 lines) · **Status:** Phase 1 (audit only; no code changed)

The design system lives in `src/app/globals.css`, `docs/THEME.md` and `src/components/ui/*`. This report measures how far each page and component drifts from it, and proposes the order in which to fix them.

---

## 0. Summary

| Metric | Count |
|---|--:|
| Hex colors in JSX | **0** |
| `rgba()` inside arbitrary classes (`shadow-[…rgba(20,10,6,…)]`) | **30** in 9 files |
| Tailwind default palette classes (`emerald`, `rose`, `amber`, `blue`, `red`, `purple`) | **161** in 11 files |
| `bg-white` / `bg-black` / `text-white` / `border-black` literals | **262** |
| `dark:` overrides | **814**, of which **623** a semantic token already covers |
| Fixed `neutral-*` steps (should mostly be semantic tokens) | **1,860** |
| Legacy `font-serif` | **51** (plus 27 `font-display`, 34 redundant `font-sans`) |
| `style={{}}` | **13**, all dynamic widths, transforms or positions; **none set a color** |
| Classes that render nothing (`shadow-luxury`, `animate-fadeIn`, `animate-in`, `py-0.2`) | **36** |
| Shared classes (`btn-*`, `card-*`, `form-*`, `text-h*`, `table-*`) used **outside** `components/ui` | **0** |
| `<Card>` used on any page | **0** (only `Login.jsx` imports it) |
| `<DataTable>` used anywhere | **0** (7 tables are hand-rolled) |
| `<Input>` / `<Select>` used on any page | **0** (only `Login.jsx`); **65** raw fields with **45** distinct styles |
| Hand-rolled overlays (`fixed inset-0`) outside `ui/` | **18** in 11 files |

### Headline findings

1. **The shared classes were defined but never adopted.** Pages import `<Button>`, `<Badge>` and `<PageHeader>`, but every card, input, table, heading and label is a hand-written utility string. The same card markup exists in **47 variants**.
2. **Dark mode is broken in 11 files** (⚠ in §1). They use `bg-white` with no `dark:` counterpart, or `bg-ink/60` backdrops. `ink` turns light in dark mode, so those backdrops go pale.
3. **The shared components have their own defects** (§4.1). `Modal` has no dark mode at all. `Select` uses `rose-400`. `PageHeader`, `Modal`, `Drawer`, `EmptyState` and `ConfirmDialog` still use `font-serif`. Every `ui/*` component except Button, Card and Badge hard-codes `neutral-*` plus `dark:` pairs instead of semantic tokens.
4. **The files split into two styling dialects.** About half use `neutral-*` with `dark:` pairs (`add`, `orders`, `users`, `transactions`, `dashboard/*`). The other half use semantic tokens mixed with `bg-white` (`list`, `security`, `categories`, `product-dashboard`, `transactions/*`). Neither is complete.
5. **36 classes produce no CSS.** `shadow-luxury` has no matching `--shadow-luxury` token, so 14 cards render with no shadow. `animate-fadeIn` and `animate-in` (16 uses) have no keyframes. `py-0.2` (6 uses) is not a valid spacing step.

---

## 1. Counts per file

Ordered by the refactor plan in §6. "Default palette" counts every utility prefix (`bg`, `text`, `border`, `fill`, `stroke`, `ring`, `divide`, gradient stops), including `dark:` variants. "`dark:` redundant" counts overrides whose value equals what a semantic token already gives in dark mode: `bg-neutral-975/950/900` → `canvas`/`surface`/`canvas-subtle`, `text-neutral-50/200/300/400/500` → `ink`/`ink-secondary`/`ink-muted`/`ink-faint`, `border-neutral-850/800` → `border`/`border-subtle`. "Dead classes" are classes that produce no CSS (see §4.1). ⚠ marks a dark-mode bug: `bg-white` with no dark counterpart, or an `ink`-colored backdrop.

| File | Lines | Hex | rgba() | Default palette | white/black literal | `dark:` total | `dark:` redundant | Fixed `neutral-*` | `style={{}}` | `font-serif` | Dead classes | Dark-mode risk |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|:-:|
| app/add/page.jsx | 1042 | 0 | 0 | 16 | 14 | 104 | 96 | 193 | 1 | 5 | 1 |  |
| app/orders/page.jsx | 852 | 0 | 0 | 0 | 16 | 98 | 79 | 175 | 0 | 5 | 3 |  |
| app/users/page.jsx | 662 | 0 | 0 | 0 | 9 | 81 | 74 | 147 | 0 | 1 | 1 |  |
| components/dashboard/MainAnalyticsSection.jsx | 463 | 0 | 2 | 0 | 3 | 20 | 18 | 68 | 1 | 4 | 0 |  |
| components/dashboard/RecentOrdersTable.jsx | 418 | 0 | 1 | 0 | 6 | 36 | 23 | 89 | 0 | 2 | 1 |  |
| components/dashboard/KpiCardsSection.jsx | 316 | 0 | 10 | 0 | 5 | 0 | 0 | 52 | 2 | 5 | 0 | ⚠ |
| components/dashboard/OperationalInsightsSection.jsx | 297 | 0 | 8 | 0 | 5 | 44 | 38 | 105 | 3 | 7 | 0 |  |
| components/dashboard/OrderDetailsDrawer.jsx | 290 | 0 | 4 | 0 | 8 | 15 | 13 | 64 | 0 | 4 | 2 |  |
| components/dashboard/DashboardHeader.jsx | 238 | 0 | 1 | 0 | 6 | 29 | 25 | 60 | 0 | 2 | 1 |  |
| components/dashboard/NeedsAttentionSection.jsx | 147 | 0 | 0 | 0 | 2 | 37 | 25 | 52 | 0 | 1 | 0 |  |
| components/dashboard/RestockModal.jsx | 146 | 0 | 0 | 0 | 2 | 0 | 0 | 20 | 0 | 2 | 1 | ⚠ |
| app/dashboard/page.jsx | 638 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 |  |
| app/list/page.jsx | 1226 | 0 | 0 | 4 | 15 | 0 | 0 | 35 | 0 | 0 | 0 | ⚠ |
| components/ProductDashboardModal.jsx | 891 | 0 | 0 | 50 | 45 | 0 | 0 | 137 | 4 | 0 | 3 | ⚠ |
| components/CategoryModal.jsx | 530 | 0 | 0 | 24 | 38 | 89 | 38 | 124 | 0 | 1 | 1 |  |
| components/ImageUploadWithZoom.jsx | 268 | 0 | 0 | 2 | 28 | 0 | 0 | 19 | 1 | 0 | 2 | ⚠ |
| app/transactions/page.jsx | 675 | 0 | 0 | 26 | 12 | 83 | 44 | 132 | 0 | 0 | 0 |  |
| components/transactions/TransactionDetailsDrawer.jsx | 317 | 0 | 0 | 13 | 6 | 0 | 0 | 0 | 0 | 0 | 4 | ⚠ |
| components/transactions/RefundModal.jsx | 180 | 0 | 0 | 7 | 2 | 0 | 0 | 0 | 0 | 0 | 1 | ⚠ |
| app/product-dashboard/[id]/page.jsx | 465 | 0 | 0 | 10 | 8 | 0 | 0 | 0 | 0 | 0 | 8 | ⚠ |
| app/security/page.jsx | 619 | 0 | 0 | 8 | 8 | 0 | 0 | 0 | 0 | 0 | 3 | ⚠ |
| app/categories/page.jsx | 534 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |  |
| app/reviews/page.jsx | 403 | 0 | 0 | 0 | 3 | 30 | 29 | 59 | 0 | 1 | 0 |  |
| components/Login.jsx | 381 | 0 | 2 | 0 | 2 | 0 | 0 | 32 | 0 | 3 | 0 | ⚠ |
| components/Navbar.jsx | 163 | 0 | 0 | 0 | 1 | 20 | 17 | 36 | 0 | 1 | 0 |  |
| components/Sidebar.jsx | 173 | 0 | 0 | 0 | 1 | 1 | 1 | 15 | 0 | 1 | 0 |  |
| components/VariantImagePicker.jsx | 77 | 0 | 0 | 0 | 0 | 6 | 6 | 12 | 0 | 0 | 0 |  |
| components/VariantPriceEditor.jsx | 70 | 0 | 0 | 0 | 1 | 6 | 6 | 13 | 0 | 0 | 0 |  |
| context/AdminAuthContext.jsx | 144 | 0 | 0 | 0 | 1 | 5 | 5 | 11 | 0 | 0 | 0 |  |
| components/ui/DataTable.jsx | 222 | 0 | 0 | 0 | 4 | 30 | 24 | 57 | 0 | 0 | 0 |  |
| components/ui/CommandPalette.jsx | 170 | 0 | 0 | 0 | 5 | 23 | 17 | 45 | 0 | 1 | 1 |  |
| components/ui/Drawer.jsx | 92 | 0 | 0 | 0 | 2 | 11 | 10 | 21 | 0 | 1 | 1 |  |
| components/ui/Tabs.jsx | 87 | 0 | 0 | 0 | 2 | 17 | 10 | 29 | 0 | 0 | 1 |  |
| components/ui/Modal.jsx | 85 | 0 | 1 | 0 | 1 | 0 | 0 | 9 | 0 | 1 | 1 | ⚠ |
| components/ui/Select.jsx | 73 | 0 | 0 | 1 | 0 | 3 | 2 | 4 | 0 | 0 | 0 |  |
| components/ui/ConfirmDialog.jsx | 72 | 0 | 0 | 0 | 0 | 6 | 3 | 6 | 0 | 1 | 0 |  |
| components/ui/Input.jsx | 71 | 0 | 0 | 0 | 0 | 2 | 2 | 4 | 0 | 0 | 0 |  |
| components/ui/PageHeader.jsx | 67 | 0 | 0 | 0 | 0 | 5 | 5 | 11 | 0 | 1 | 0 |  |
| components/ui/Badge.jsx | 66 | 0 | 0 | 0 | 0 | 1 | 1 | 3 | 0 | 0 | 0 |  |
| components/ui/Skeleton.jsx | 61 | 0 | 0 | 0 | 1 | 6 | 6 | 7 | 1 | 0 | 0 |  |
| components/ui/EmptyState.jsx | 59 | 0 | 1 | 0 | 0 | 6 | 6 | 12 | 0 | 1 | 0 |  |
| components/ui/Card.jsx, Button.jsx, ThemeContext.jsx, layout.jsx | — | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |  |
| **Total** | **13967** | **0** | **30** | **161** | **262** | **814** | **623** | **1860** | **13** | **51** | **36** | |

### Default palette usage by file

| File | Colors and lines | Maps to |
|---|---|---|
| ProductDashboardModal.jsx | `blue-50/600` L216 L242 L428 L437 L498, `emerald-50/100/400/500/700/800` L179 L261 L267 L293 L456 L465 L552, `amber-50/100/400/500/800/950` L166 L292 L308 L309 L318, `purple-50/600` L279, `red-100/800` L290, … (50 in total) | `status-info*`, `status-success*`, `status-warning*`, `status-danger*`; purple → `primary-50`/`primary` |
| transactions/page.jsx | `emerald-*` L318–328 L486, `rose-*` L335–345 L549 L570–575 | `status-success*` / `status-danger*` (`*-soft` in dark) |
| CategoryModal.jsx | `rose-*` L258 L267 L314 L342 L364 L446, `blue-*` L299 L312, `emerald-*` L380 | `status-danger*`, `status-info*`, `status-success*` |
| add/page.jsx | `amber-*` L950–963, `rose-*` L961, `emerald-*` L964 | `badge-warning`, `badge-danger`, `badge-success` |
| TransactionDetailsDrawer.jsx | `rose-*` L139–156, `emerald-*` L119 L271 L276 | `status-danger*`, `status-success*` |
| product-dashboard/[id] | `emerald-*` L234 L345 L449, `amber-*` L345, `rose-*` L395 | `status-*` |
| security/page.jsx | `emerald-*` L290–308 L450 | `status-success*` |
| RefundModal.jsx | `rose-*` L76, `amber-*` L95–96 | `status-danger*`, `status-warning*` |
| list/page.jsx | `blue-600` L1024, `red-500` L1049 L1062 | `status-info`, `status-danger` |
| ImageUploadWithZoom.jsx | `red-600` L157 | `status-danger` |
| ui/Select.jsx | `dark:text-rose-400` L66 | `.form-error` |

### Inline `style={{}}` review (all 13 can stay)

| Location | Value | Verdict |
|---|---|---|
| add/page.jsx:929 | `transform` / `transformOrigin` for hover zoom | Keep (dynamic) |
| ImageUploadWithZoom.jsx:244 | `transform: scale()` for lightbox zoom | Keep (dynamic) |
| MainAnalyticsSection.jsx:314 | `left` / `top` % for chart tooltip | Keep (dynamic) |
| ui/Skeleton.jsx:22 | `width` / `height` from props | Keep (API) |
| ProductDashboardModal.jsx:438, 466, 615, 769 · KpiCardsSection.jsx:302, 307 · OperationalInsightsSection.jsx:83, 266, 276 | `width: N%` progress bars | Keep the width. Move the markup into a new `<ProgressBar>` (§5) so the style lives in one place |

---

## 2. Repeated class strings (3+ occurrences)

These are exact repeats after normalizing class order (60 groups). Near-duplicates across files are grouped as families in §4.

| # | Pattern (abridged) | Where | Proposal |
|--:|---|---|---|
| 1 | `bg-white … rounded-xl border border-neutral-200 p-4 sm:p-5 shadow-[0_1px_3px_rgba(…)] flex flex-col justify-between … hover:shadow-[…]` | KpiCardsSection.jsx:129, 164, 204, 239, 270 · OperationalInsightsSection.jsx:57, 101, 158, 224 (+ `dark:`) | **`<StatCard>`** with new class `.stat-card` = `card card-hover p-4 sm:p-5 flex flex-col justify-between min-w-0` |
| 2 | `bg-white dark:bg-neutral-950 p-4 rounded-xl border … shadow-2xs` | orders/page.jsx:401, 412, 423, 434 | `<StatCard>` |
| 3 | `bg-white dark:bg-neutral-950 rounded-xl border … p-5 shadow-2xs` | transactions/page.jsx:303, 316, 333, 350 | `<StatCard>` |
| 4 | `bg-white/80 backdrop-blur-xs p-5 rounded-2xl border border-hairline shadow-luxury` | product-dashboard/[id]/page.jsx:221, 230, 239, 253 | `<StatCard>` (also fixes the dead `shadow-luxury`) |
| 5 | `bg-white p-3.5 rounded-xl border border-neutral-200/90 shadow-2xs` | ProductDashboardModal.jsx:239, 258, 276, 305 | `<StatCard size="sm">` |
| 6 | `text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 truncate` and 22 sibling variants | KpiCardsSection.jsx:132, 167, 207, 242, 273 · product-dashboard:222, 231, 240, 254 · ProductDashboardModal.jsx:241, 260, 278, 307 · security:248, 257 · TransactionDetailsDrawer.jsx:107, 125 · OrderDetailsDrawer.jsx:162, 196, 237 | New **`.text-eyebrow`** (muted counterpart of `.text-overline`) |
| 7 | `font-serif text-xl sm:text-2xl font-normal tracking-tight text-neutral-950 truncate` | KpiCardsSection.jsx:140, 175, 215, 250, 281 · orders:405… | New **`.text-stat`** |
| 8 | `text-2xl font-bold text-ink font-display` | product-dashboard:225, 244, 258 · transactions:306… | `.text-stat` |
| 9 | `bg-white dark:bg-neutral-950 p-5 sm:p-6 rounded-xl border … shadow-2xs space-y-4` | add/page.jsx:469, 528, 558, 698 | **`<SectionCard title description actions>`** (built on `Card` + `.section-header`) |
| 10 | `flex items-center justify-between gap-4 border-b … pb-3` + `h3 font-serif text-sm font-medium …` + `p text-xs text-neutral-500 … mt-0.5` | add/page.jsx:470–476 · OperationalInsightsSection.jsx:59, 103, 160, 226 · NeedsAttentionSection.jsx:50 · RecentOrdersTable.jsx:119–124 · MainAnalyticsSection.jsx:118–125, 343–344 | New **`.section-header`**, title → `.text-h5` (see §4 decision D2), description → `.text-body-sm` |
| 11 | `bg-white border border-neutral-200 rounded-xl p-4 space-y-3 shadow-[…]` + `h3 text-[10px] … uppercase tracking-[0.14em]` | OrderDetailsDrawer.jsx:116, 161, 195, 236 | `<SectionCard size="sm">` with `.text-eyebrow` title |
| 12 | `h3 font-semibold text-xs uppercase tracking-wider` | TransactionDetailsDrawer.jsx:142, 167, 188, 217, 263 | `.text-eyebrow` |
| 13 | `label block text-xs font-semibold text-neutral-950 dark:text-neutral-50 mb-1.5` | add/page.jsx:530, 544, 562, 586, 609, 626, 644 | `<Input label>` / `<Select label>` / `.form-label` |
| 14 | `label block font-semibold text-neutral-700 uppercase tracking-wider mb-1(.5)` | list/page.jsx:887, 900, 914, 928, 943, 958, 982, 1106, 1126, 1151, 1166 | `.form-label` |
| 15 | `label block (text-xs) font-semibold text-neutral-950 … mb-1` | users/page.jsx:485, 498, 512, 552, 566, 580, 594, 610 | `<Input label>` |
| 16 | `label … uppercase tracking-wider …` | security:408, 515, 530, 579 · CategoryModal.jsx:341, 477, 491 | `.form-label` |
| 17 | `input w-full px-3 py-2 border border-neutral-300 rounded-lg focus:border-black …` | list/page.jsx:890, 903, 917, 931, 946 | `<Input>`. `focus:border-black` is off-brand; the focus color should be `ring`/`primary` |
| 18 | `input w-full px-3 py-2 border … rounded-lg bg-neutral-50 dark:bg-neutral-975 …` | users/page.jsx:555, 569, 583, 613 · add/page.jsx:612, 629, 647, 669, 684 | `<Input>` (`.form-input`) |
| 19 | `input w-full px-3.5 py-2 … text-xs bg-white dark:bg-neutral-975 …` | users/page.jsx:488, 501, 515 | `<Input>` |
| 20 | `input px-3 py-2 text-sm rounded-xl bg-white border-hairline focus:border-accent` | security:411, 518, 533, 582 | `<Input>` |
| 21 | `fixed inset-0 z-50 bg-ink/60 backdrop-blur-xs flex items-center justify-center p-4` | security/page.jsx:359, 448, 504, 568 | `<Modal>`. `bg-ink/60` turns pale in dark mode |
| 22 | `Search w-3.5 h-3.5 text-neutral-500 … absolute left-3 top-1/2 -translate-y-1/2` + its `input pl-9` | orders:508 · reviews:202 · users:290 · RecentOrdersTable:141 · list:605 · transactions:372 | New **`<SearchInput>`** (search icon, clear button, `form-input-sm`) |
| 23 | `Link group p-3 rounded-lg border … bg-neutral-50 … hover:border-primary …` + `span text-xs font-semibold …` + `span text-[10px] …` + `ArrowRight …` | NeedsAttentionSection.jsx:61–78, 82–99, 103–120, 124–141 | New **`.list-row-link`**; map the 4 rows in code |
| 24 | `div p-1.5 (sm:p-2) bg-neutral-50 … border … text-primary rounded-md/lg shrink-0` | KpiCardsSection.jsx:135, 170, 210, 245, 276 · OperationalInsightsSection.jsx:64, 108, 231 · MainAnalyticsSection.jsx:346 | New **`.icon-chip`** |
| 25 | `div flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400` | add/page.jsx:898 · orders:402, 413, 424, 435 | Absorbed by `<StatCard>`; elsewhere `.text-body-sm` |
| 26 | `div text-[11px] text-neutral-500 dark:text-neutral-400 truncate` · `p text-[11px] text-neutral-500 mt-0.5 truncate` · `p text-[11px] text-ink-muted mt-1 font-sans` | CategoryModal:385 · OperationalInsights:62, 106, 229 · ProductDashboardModal:252, 270, 299, 326 · product-dashboard:226, 235, 249, 267 | `.text-caption` |
| 27 | `p text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 (font-sans)` | MainAnalytics:125, 344 · RecentOrdersTable:124 · ui/Drawer:59 · add:475 · reviews:288 · OrderDetailsDrawer:103 | `.text-body-sm` |
| 28 | `h2 font-serif text-base font-medium text-neutral-950 dark:text-neutral-50 tracking-tight` | MainAnalytics:118, 343 · RecentOrdersTable:119 | `.text-h4` |
| 29 | `w-full max-w-full min-w-0 space-y-6 pb-12` | orders:377 · reviews:165 · users:245 (+ variants in dashboard and add) | New **`.page-stack`** |
| 30 | `button py-3 / py-3.5 text-xs font-semibold/bold border-b-2 …` | product-dashboard:274, 282, 290 · ProductDashboardModal.jsx:335, 349, 363 | `<Tabs variant="underline">` |
| 31 | `button px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded text-xs …` | ImageUploadWithZoom.jsx:199, 207, 215 | New `.btn-on-dark` variant (lightbox toolbar) |
| 32 | `Button w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400` (icon class) | DashboardHeader.jsx:106, 139, 146 · OrderDetailsDrawer.jsx:270 | Icons inherit color from `.btn-*`. Drop the color classes |
| 33 | `kbd font-mono bg-white dark:bg-neutral-850 px-1.5 py-0.5 rounded border …` | ui/CommandPalette.jsx:111, 159 (×2), 160 | New **`.kbd`** |
| 34 | `animate-spin rounded-full border-2/3 border-neutral-200 border-t-black …` | dashboard:539 · product-dashboard:129 · categories:330 · security:212 · transactions:256 · orders:596, 741 · users:320 · reviews:229 · CategoryModal:521 · ProductDashboardModal:194, 382 | New **`<Spinner>`** / `.spinner` |

---

## 3. Hand-rolled UI instead of `src/components/ui`

### Buttons: 122 raw `<button>` in 29 files
These have about 40 distinct size signatures. About half look like buttons. The rest are tabs, chips, row toggles, menu items or close icons.

| Kind | Locations | Replace with |
|---|---|---|
| Solid action buttons (`bg-neutral-950` / `bg-black` / `bg-primary`) | add:809, 1026 · list:1187 · CategoryModal:514 · ImageUploadWithZoom:251 · ProductDashboardModal:867 · OperationalInsights:205 | `<Button variant="tertiary"\|"primary">` |
| Outline/secondary buttons (`border px-3–5 py-1.5–2`) | list:733, 1180 · orders:449, 468, 488 · categories:385, 406, 420 · CategoryModal:270, 506 · Navbar:61 · RecentOrdersTable:323, 333, 341, 348 · DashboardHeader:153 · transactions:398 | `<Button variant="secondary"\|"outline" size="sm">` |
| Icon-only buttons (`p-1`–`p-2`, `rounded`/`md`/`lg`/`full`, 23 instances, 5 radii) | categories:39, 322 · list:826 · orders:651 · transactions:481, 558, 621 · ProductDashboardModal:225 · CategoryModal:245 · Navbar:79, 90 · OrderDetailsDrawer:105 · RecentOrdersTable:306 · ImageUploadWithZoom:121, 224 · ui/Modal:63 · ui/Drawer:65 | `<Button variant="ghost" size="icon">` (add `icon-sm`, §5) |
| Danger ghost (`bg-rose-50 text-rose-700`) | transactions:570 · list:1049, 1062 | `<Button variant="danger" size="xs">` |
| Underline tabs | product-dashboard:274–290 · ProductDashboardModal:335–382 · CategoryModal:414 · Login:252, 263 | `<Tabs>` |
| Status filter chips | orders:464–480 (`STATUS_OPTIONS` chips) · list:620 chips · transactions:394 | `<Tabs variant="pill">`, or a new `.chip` / `.chip-active` |
| Dropdown menu items | orders:772–800 (kebab menu) · RecentOrdersTable (kebab) | New `.menu` / `.menu-item` classes (styling only, open/close logic unchanged) |
| Pagination arrows | transactions:621–633 · RecentOrdersTable:400–407 | New `<Pagination>` |
| Shared components themselves | ui/DataTable:54, 196, 205 · ui/Tabs · ui/Modal · ui/Drawer · ui/CommandPalette | Use `.btn` classes internally |

### Cards: 104 card-like containers in 27 files, 47 variants; `<Card>` used 0 times on pages
Every page panel is a `div` with `bg-white|bg-surface … rounded-xl|2xl border … p-*`. The stat cards (§2 #1–8) and section cards (§2 #9–11) account for 45 of them. The rest are table wrappers (orders:577, users:303, transactions:367, list:684, categories:356, 431) and inset panels (`bg-neutral-50 p-2.5–4 rounded-lg`: add:737, 909 · list:1032 · ProductDashboardModal:406, 827 · CategoryModal:372).
→ Replace with `<Card>`, `<SectionCard>` and `<StatCard>`, plus a new `.card-inset` class for nested panels.

### Badges: 13 hand-rolled pills in 5 files
add:935, 950, 959, 996 · orders:459, 479, 693, 712 · users:373, 378 · CategoryModal:380 · ProductDashboardModal:290–293 (stock-state pills with `red`/`amber`/`emerald`) · transactions status cells. → `<Badge variant size="sm">`. The two `px-1.5 py-0.2 font-mono` count pills in orders:459, 479 become `<Badge variant="neutral" size="sm">`. The tab-count pills inside `ui/Tabs` move to `.badge` classes.

### Inputs: 65 raw fields in 19 files, 45 variants; `<Input>`/`<Select>` used only in Login
- **add/page.jsx** 533, 547 (textarea), 565, 589 (select), 612, 629, 647, 669, 684, 746, 790
- **list/page.jsx** 606, 890–985 (edit modal), 1034, 1068, 1091
- **users/page.jsx** 291, 488, 501, 515, 555, 569, 583, 613
- **orders/page.jsx** 509, 529, 545, 728. `Input` and `Select` are imported but unused.
- **security** 411, 518, 533, 582 · **transactions** 373 · **reviews** 203, 212 · **categories** 300 · **DashboardHeader** 198, 207 · **CategoryModal** (6) · **RefundModal** (2 + textarea) · **RestockModal** (1) · **VariantPriceEditor** (1)
- Variance: text-xs vs text-sm; `bg-neutral-50` vs `bg-white` vs `bg-surface` vs transparent; `rounded-md`/`lg`/`xl`; focus `primary` / `accent` / `black` / `neutral-950`; padding from `px-2 py-1` to `px-3.5 py-2.5`.
- Some fields stay raw on purpose but should use `.form-input form-input-sm`: inline table edits (list:1034, 1068; add:790). Checkboxes and file inputs are not counted.

### Modals and drawers: 14 hand-rolled overlay shells (18 `fixed inset-0` layers) in 11 files
| Location | Kind | Replace with |
|---|---|---|
| security:359, 448, 504, 568 | 4 dialogs | `<Modal>` |
| users:530 | Dialog (alongside a proper `<Drawer>` at 434) | `<Modal>` |
| list:870 | Edit-product dialog | `<Modal maxWidth="max-w-2xl">` |
| DashboardHeader:189 | Custom date-range dialog | `<Modal>` |
| CategoryModal:224 | Full modal | `<Modal>` (needs a `footer` prop, §5) |
| RestockModal:63 · RefundModal:64 | Modals | `<Modal>` |
| OrderDetailsDrawer:81 · TransactionDetailsDrawer:65 | Drawers | `<Drawer>` (both already re-implement its header and footer) |
| ProductDashboardModal:143 | Large tabbed modal | `<Modal>` with a custom header slot, or keep the shell and use `.overlay-backdrop` |
| ImageUploadWithZoom:174 | Lightbox (intentionally black) | Keep custom; use a new `.lightbox-backdrop` |

### Tables: 7 hand-rolled `<table>`; `<DataTable>` used 0 times
orders:579 and users:305 are near-copies of `DataTable`, with their own density toggle (`paddingClass` / `headerPaddingClass`, orders:373–374). transactions:434 · RecentOrdersTable:186 · list:686 · product-dashboard:305 · ProductDashboardModal:513.
→ **orders, users, transactions and RecentOrdersTable** become `<DataTable>`, which already supports `render`, sorting, selection, density and pagination. **list** (inline editing) and the two small product-analytics tables keep raw `<table>` but switch to the `table-*` classes. See decision D5.

### Page headers
PageHeader is used in add, orders, users, list, categories, reviews, security and transactions. Hand-rolled headers: **DashboardHeader.jsx:72** (an `h1` with the same classes as PageHeader plus a date toolbar; should render `<PageHeader actions={…}>`) and **product-dashboard/[id]/page.jsx:195** (`h1 font-display text-xl sm:text-2xl font-medium`).

---

## 4. Inconsistencies

### 4.1 Defects in the design system itself (fix first, in Phase 2)
| # | Where | Problem |
|--:|---|---|
| 1 | `ui/Modal.jsx` | No dark mode: `bg-neutral-50`, `bg-white`, `text-neutral-950`, no `dark:`. Arbitrary `shadow-[…rgba(20,10,6,0.18)]`. `font-serif` title. Every `ConfirmDialog` therefore renders light in dark mode. |
| 2 | `ui/Select.jsx:66–67` | Error text uses `dark:text-rose-400`; hint is hand-styled. Should use `.form-error` / `.form-hint` like `Input`. |
| 3 | `ui/Tabs.jsx:40` | `py-0.2` is not a valid step (renders nothing). Active count uses `dark:bg-status-warning-deep`, a warning color used for the primary state. |
| 4 | `ui/PageHeader`, `Modal`, `Drawer`, `EmptyState`, `ConfirmDialog`, `CommandPalette` | `font-serif` plus ad-hoc sizes instead of `text-h1` / `text-h3` / `text-body-sm`. PageHeader's title is `font-normal`, while `.text-h1` is `font-semibold`. See D2. |
| 5 | `ui/DataTable`, `Tabs`, `Drawer`, `EmptyState`, `Skeleton`, `CommandPalette`, `Input`, `Select`, `PageHeader` | 103 `dark:` pairs that semantic tokens replace (`bg-white dark:bg-neutral-950` → `bg-surface`, etc.). DataTable uses neither `.table-head` nor `.table-row`. |
| 6 | `globals.css` | `shadow-luxury` (bare) is used 14× but only `-sm/-md/-lg/-xl` exist. `animate-fadeIn` (10×) and `animate-in fade-in slide-in-*` (6×, from the uninstalled `tailwindcss-animate` plugin) have no keyframes. |
| 7 | `globals.css:291` `.active` | Global legacy class with `color: #FFFFFF`. It is unscoped and leaks into anything named `active`. Verify nothing uses it, then remove or scope it to the sidebar. |
| 8 | `globals.css:236–240` | `btn-secondary`, `btn-tertiary`, `btn-outline`, `btn-danger` and the `badge-*` classes use `dark:` with fixed `neutral-*` steps. Acceptable where no semantic token exists (inverted tertiary), but `btn-secondary` could be `bg-surface`. |
| 9 | `ui/Card.jsx` | Variant `canvas` produces `card bg-canvas`, two competing `bg-*` classes. Should be its own `.card-canvas` class. |
| 10 | `ui/Badge.jsx` | Default variant is `tertiary` (solid black). Pages pass `accent`, a legacy alias. Fine, but `dotColors.default` uses `dark:` neutrals. |
| 11 | `docs/THEME.md` | Does not document `canvas-subtle`, `surface-sand`, `border-subtle`, `border-dark`, the `accent*` aliases, `admin-sidebar-*`, radius, shadow or motion tokens, the `Modal` / `Drawer` / `DataTable` / `Tabs` / `PageHeader` / `EmptyState` / `Skeleton` / `ConfirmDialog` APIs, or `.skeleton-shimmer` / `.scrollbar-none`. |
| 12 | Dark-mode backdrops | `bg-ink/60` (security ×4, RefundModal, TransactionDetailsDrawer) becomes `neutral-50/60`, a pale scrim, in dark mode. Backdrops must use a fixed dark color. |

### 4.2 Pattern drift across pages
| Area | What exists today | Proposed standard |
|---|---|---|
| **Button sizes** | About 40 signatures. Text `[11px]`/`xs`/`sm`. Padding `p-1`→`px-5 py-2`. Radius `rounded`, `md`, `lg`, `full`. One `h-9` | `btn-xs` chips and inline actions, `btn-sm` toolbars and table actions, `btn-md` page and form actions, `btn-icon` / new `btn-icon-sm` icon-only. Radius always `rounded-lg` (built into `.btn`). |
| **Card padding** | `p-3`, `p-3.5`, `p-4`, `p-4 sm:p-5`, `p-5`, `p-5 sm:p-6`, `p-6`, `px-8 py-9` | Section card `p-5` (`.card-body`). Stat card `p-4 sm:p-5`. Inset panel `p-3`. Modal and drawer bodies `p-6` (from the component). The Login card keeps its own padding. |
| **Border radius** | `rounded-xl` 109, `rounded-lg` 108, `rounded-full` 66, `rounded-md` 59, `rounded` 48, `rounded-2xl` 26, `rounded-xs` 21 | Cards, modals and table shells `xl`. Inputs, buttons and inset panels `lg`. Icon chips, kbd and small toggles `md`. Pills and avatars `full`. `rounded-2xl` → `xl` (product-dashboard, security, add:907). `rounded` / `rounded-xs` → `md` (Skeleton keeps `xs` for text lines). |
| **Shadows** | 12 kinds: `shadow-2xs` 31, arbitrary `rgba` 30, `shadow-2xl` 16, dead `shadow-luxury` 14, `shadow-xs` 11, `xl` 4, `sm` 2, `md` 1 | Cards `shadow-luxury-sm` (via `.card`). Hover `shadow-luxury-md` (`.card-hover`). Menus and popovers `shadow-luxury-lg`. Modals and drawers `shadow-luxury-xl`. The arbitrary `0_1px_3px_rgba(20,10,6,0.04)` is the first layer of `luxury-sm`, so this swap is visually identical. |
| **Heading sizes** | 31 distinct h1–h4 signatures. Section `h3` ranges from `text-[10px]` to `text-lg`. Families: `font-serif` 51, `font-display` 27, `font-heading` 1 | Page title `text-h1` (via PageHeader). Modal and drawer title `text-h3`. Chart and table card title `text-h4`. Section-card title `text-h5` (new, `text-sm font-medium`; see D2). Uppercase micro-headings `.text-eyebrow`. |
| **Eyebrow / micro labels** | 54 uses, 23 variants. `text-[9px]`/`[10px]`/`[11px]`. Tracking `wider`, `[0.14em]`, `[0.18em]`, `[0.2em]`, `[0.3em]`. Weight medium/semibold/bold | One `.text-eyebrow` (`text-[11px]`, uppercase, `tracking-wider`, `font-semibold`, `text-ink-muted`). `.text-overline` stays for the primary-colored brand variant (Sidebar, Login). |
| **Form labels** | 56 labels, 22 variants. Sentence case (add, users) vs `uppercase tracking-wider` (list, security, CategoryModal, Login, RefundModal, DashboardHeader). Colors `neutral-950`/`700`/`800`/`500`, `ink` | `.form-label` everywhere (sentence case, `text-xs font-medium`, `ink-secondary`). See D3. |
| **Inputs** | 45 variants (see §3) | `.form-input` (`text-sm`, `bg-surface`, `rounded-lg`, primary focus ring). New `.form-input-sm` (`text-xs`, `py-1.5`) for filter bars and dense forms. See D4. |
| **Table headers** | 7 styles. Sentence-case `font-medium text-xs` (orders, users, RecentOrders, DataTable) vs `uppercase text-[11px] semibold` (transactions) vs `uppercase text-[10px] bold` (ProductDashboardModal, product-dashboard). Cell padding `py-2.5 px-3` → `px-5 py-3.5` | `.table-head` (exists: uppercase 11px semibold muted) + new `.table-th` / `.table-td` (`px-4 py-3` / `px-4 py-3.5`) + `.table-compact` modifier. See D5. |
| **Overlays** | 10 backdrop styles: `neutral-950/50`, `/60`, `ink/60` (bug), `black/50`, `/60`, `/80`, none | `.overlay-backdrop` = `bg-neutral-950/60 backdrop-blur-xs` (fixed in both modes). `.lightbox-backdrop` = `bg-neutral-975/90`. |
| **Spacing scale** | Page stacks `space-y-6` / `sm:space-y-7`, `pb-12` / `pb-20`. Grid gaps `gap-3 sm:gap-4` vs `gap-4`. Section internals `space-y-3` / `4` | `.page-stack` (`space-y-6 pb-12`). Grids `gap-4`. Card internals `space-y-4`. |
| **Stat values** | `font-serif text-xl sm:text-2xl font-normal` (orders, KPI) vs `text-2xl font-bold font-display` (transactions, product-dashboard) | `.text-stat`. See D2. |
| **Fonts** | 34 `font-sans` repeat the body default. 38 `font-mono` (IDs, kbd) | Drop `font-sans`. Keep `font-mono` for IDs (add `--font-mono` to THEME.md). |
| **Status colors** | Transactions and drawers use `emerald`/`rose` text directly; others use `Badge` | `status-*` tokens with `*-soft` in dark, or `<Badge>`. |

---

## 5. Gaps in the design system

| Pattern | Seen | Proposal | Type |
|---|--:|---|---|
| Stat / KPI card | ~25 (orders 4, transactions 4, KpiCards 5, OperationalInsights 4, product-dashboard 4, ProductDashboardModal 4) | `<StatCard label value icon hint trend tone size>` + `.stat-card`, `.text-stat` | Component + classes |
| Section card (titled panel) | ~15 (add 4, OrderDetailsDrawer 4, TransactionDetailsDrawer 3, MainAnalytics 2, RecentOrders 1, NeedsAttention 1) | `<SectionCard title description actions size>` on top of `Card` + `.section-header` | Component + class |
| Filter bar / toolbar | orders:504, users:289, reviews:200, transactions:369, list:603, RecentOrdersTable:138, categories:295 | `.toolbar` (card with responsive flex/grid, `gap-3`) + `<SearchInput>` | Class + component |
| Search input | 6 | `<SearchInput value onChange onClear placeholder>` | Component |
| Textarea | add:547, list:903, RefundModal, CategoryModal | `<Textarea>` (same API as `Input`) | Component |
| Form section / field grid | add (4 sections), users drawer, list edit modal, CategoryModal | `.form-grid` (`grid gap-4 sm:grid-cols-2`) + `.form-field` (`flex flex-col gap-1.5`) for custom controls | Classes |
| Eyebrow label | 54 | `.text-eyebrow` | Class |
| Status dot | 16 (10 variants, `w-1.5`/`2`/`2.5`) | `.status-dot` + `.status-dot-{primary,success,warning,danger,info,neutral}` | Classes |
| Avatar / initials | RecentOrdersTable:251 (+ `getAvatarBg`), ProductDashboardModal:670, security:450, Login:160 | `<Avatar name size>` (hash-to-tone logic moves out of RecentOrdersTable) + `.avatar-{sm,md,lg}` | Component |
| Pagination | transactions:621–633, RecentOrdersTable:400–407, DataTable footer | `<Pagination page totalPages onPageChange>`, reused inside DataTable | Component |
| Progress / meter bar | 9 (KpiCards, OperationalInsights, ProductDashboardModal) | `<ProgressBar value tone size>` + `.progress-track` / `.progress-fill` | Component |
| Spinner | 12 hand-rolled + Button | `<Spinner size>` + `.spinner` | Component + class |
| Icon chip | 9 | `.icon-chip` | Class |
| Inset panel | ~8 | `.card-inset` (`bg-canvas border border-border rounded-lg p-3`) | Class |
| List row link | NeedsAttention ×4 | `.list-row-link` | Class |
| Dropdown menu | orders kebab, RecentOrdersTable kebab | `.menu`, `.menu-item`, `.menu-item-danger` (styling only) | Classes |
| Filter chips | orders status chips, list chips | `.chip`, `.chip-active` (or `<Tabs variant="pill">` where they are true tabs) | Classes |
| Kbd | CommandPalette ×4, list:615 | `.kbd` | Class |
| Overlay backdrop | 18 | `.overlay-backdrop`, `.lightbox-backdrop` | Classes |
| Chart tooltip | MainAnalytics:314 | `.chart-tooltip` (inverted surface) | Class |
| Page wrapper | 5 | `.page-stack` | Class |
| Small icon button | 23 | `btn-icon-sm` (`p-1.5`) | Class |
| Button on dark | ImageUploadWithZoom ×3 | `btn-on-dark` | Class |
| Animations | 16 dead uses | `--animate-fade-in`, `--animate-slide-in-right`, `--animate-scale-in` + keyframes in `@theme` | Tokens |
| `Modal` footer / size | CategoryModal, RefundModal, RestockModal, list edit modal all hand-roll footers | Add a `footer` prop and a `size` prop (`sm`/`md`/`lg`/`xl`) to `Modal` | Component API |

---

## 6. Prioritized plan

### Before starting
- **This folder is not a git repository.** Run `git init && git add -A && git commit` (or make a snapshot) before Phase 2, so every refactored file has a reviewable diff. `_backup_before_theme_src/` is an older snapshot and is not tracked.
- **`npm run build` will fail as-is.** `next.config.mjs` throws when `NEXT_PUBLIC_BACKEND_URL` / `NEXT_PUBLIC_STORE_URL` are missing in production mode, and only `.env.example` exists. Phase 4 needs a `.env.local` or exported variables.

### Phase 2: extend and fix the design system (no page changes)
1. **globals.css:** add the classes from §5. Add the missing animation tokens and keyframes. Replace the dead `shadow-luxury` uses during refactor (no alias). Scope or remove `.active`. Add `.card-canvas`.
2. **Fix the shared components** (§4.1): Modal (dark mode, `footer`, `size`, `.overlay-backdrop`, `text-h3`), Drawer, DataTable (`table-*` classes, `<Pagination>`), Tabs, Select, PageHeader (`text-h1`), EmptyState, Skeleton, ConfirmDialog, CommandPalette (`.kbd`). Switch all of them to semantic tokens and drop the redundant `dark:` classes.
3. **New components:** `StatCard`, `SectionCard`, `SearchInput`, `Textarea`, `Pagination`, `Avatar`, `ProgressBar`, `Spinner`. Export them from `ui/index.js`.
4. **THEME.md:** document every token, class and component, with a usage example for each.

### Phase 3: refactor, in this order
| # | Files | Size and issues | Main moves |
|--:|---|---|---|
| 1 | `app/add/page.jsx` (+ `VariantImagePicker`, `VariantPriceEditor`) | 1,042 lines · 104 `dark:` · 193 `neutral-*` · 16 default colors | 4 `SectionCard`, 11 fields → `Input`/`Select`/`Textarea`, preview pills → `Badge`, `text-eyebrow` |
| 2 | `app/orders/page.jsx` | 852 · 98 `dark:` · 175 `neutral-*` | 4 `StatCard`, `.toolbar` + `SearchInput`, table → `DataTable`, kebab → `.menu`, chips |
| 3 | `app/users/page.jsx` | 662 · 81 `dark:` · 147 `neutral-*` | Table → `DataTable`, dialog:530 → `Modal`, drawer form → `Input` |
| 4 | `components/dashboard/*` + `app/dashboard/page.jsx` | 2,953 lines · 2 ⚠ (KpiCards, RestockModal) · 27 `font-serif` · 26 rgba shadows | `StatCard` (KPI ×5, insights ×4), `SectionCard`, `.icon-chip`, `ProgressBar`, `.list-row-link`, `Drawer`/`Modal`, `PageHeader` in DashboardHeader, `Spinner` |
| 5 | `app/list/page.jsx` + `ProductDashboardModal` + `ImageUploadWithZoom` + `CategoryModal` | 2,915 lines · 3 ⚠ · 80 default colors · 126 white/black literals | Edit modal → `Modal` + `Input`, tabs → `Tabs`, analytics cards → `StatCard`, `status-*` tokens, `.lightbox-backdrop` |
| 6 | `app/transactions/page.jsx` + `TransactionDetailsDrawer` + `RefundModal` | 1,172 lines · 2 ⚠ · 46 default colors | `StatCard`, `DataTable` + `Pagination`, `Drawer`/`Modal`, fix `bg-ink/60` |
| 7 | `product-dashboard/[id]`, `security`, `categories`, `reviews` | 2,021 lines · 2 ⚠ · 11 dead `shadow-luxury` | `StatCard`, 4 security dialogs → `Modal`, `Tabs`, `PageHeader` |
| 8 | `Login`, `Navbar`, `Sidebar`, `AdminAuthContext` | 861 lines · Login ⚠ | `Card`, `text-overline`, `.nav-link` (currently unused) in Sidebar |

Approximate goal after Phase 3: 0 default colors, 0 rgba, 0 dead classes, `dark:` down from 814 to under 60 (only inverted surfaces and status `*-soft` text), and fixed `neutral-*` down from 1,860 to under 150 (brand-fixed surfaces such as the sidebar, lightbox and tooltips).

### Decisions needed before Phase 2
These are the rule 7 standardizations. The **recommended** option is what I'll do unless you say otherwise.

- **D1. Dead classes come alive.** `shadow-luxury` → `shadow-luxury-sm` adds a shadow to 14 cards that currently have none, and defining `animate-fade-in` adds an entrance animation to 16 overlays. *Recommended:* yes to both, since that was the original intent.
- **D2. Heading weight.** PageHeader titles and stat values are `font-normal` today; `.text-h1`–`.text-h4` are `font-semibold`. *Recommended:* adopt the typography classes as defined, so titles get slightly bolder. Add `.text-h5` (`text-sm font-medium`) so section-card titles keep their current size.
- **D3. Form label style.** Sentence case (add, users, `<Input>`) vs uppercase tracked (list, security, CategoryModal). *Recommended:* sentence case `.form-label`.
- **D4. Input size.** Most page inputs are `text-xs` on `bg-neutral-50`; `.form-input` is `text-sm` on `bg-surface`. *Recommended:* `.form-input` (text-sm) for forms, and the new `.form-input-sm` (text-xs) for filter bars and table-inline fields.
- **D5. Tables.** *Recommended:* migrate orders, users, transactions and RecentOrdersTable to `<DataTable>`. This keeps their density, sort and selection behavior but makes their headers uppercase (`.table-head`). Keep list and the two product-analytics tables as raw `<table>` with `table-*` classes.
