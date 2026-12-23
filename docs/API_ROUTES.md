# Forever API: routes used by the Admin panel

> **Source of truth:** this document was reverse-engineered from the `forever-admin` client code
> (every `axios` call in `src/`). The backend (`forever-backend`) is not in this repo, so request
> shapes, response fields and role rules are **what the admin sends and reads**, not necessarily
> everything the backend accepts or returns. Lines marked **⚠ verify** need confirming against the
> backend source.
>
> Snapshot date: 2026-12-07 · Endpoints documented: **31** · All under `/api/v1`

---

## Contents

1. [Conventions](#1-conventions)
2. [Endpoint index](#2-endpoint-index)
3. [Auth & session](#3-auth--session)
4. [Two-factor authentication](#4-two-factor-authentication)
5. [Users (admin only)](#5-users-admin-only)
6. [Products](#6-products)
7. [Categories](#7-categories)
8. [Orders & dashboard analytics](#8-orders--dashboard-analytics)
9. [Reviews](#9-reviews)
10. [Payments](#10-payments)
11. [Data models (as observed)](#11-data-models-as-observed)
12. [Problems that block scaling](#12-problems-that-block-scaling)
13. [Proposed v2 route map](#13-proposed-v2-route-map)
14. [Migration plan](#14-migration-plan)

---

## 1. Conventions

### Base URL

```
${NEXT_PUBLIC_BACKEND_URL}/api/v1      # default http://localhost:4000
```

Defined in [src/context/AdminAuthContext.jsx](../src/context/AdminAuthContext.jsx). There is no shared
axios instance: every page builds the URL and headers itself.

### Authentication

| Item | Current behaviour |
| --- | --- |
| Header | `token: <JWT>` (custom header, **not** `Authorization: Bearer`) |
| Storage | `localStorage["token"]` |
| Expiry | Client decodes the JWT and logs out at `exp`. No refresh token. |
| JWT payload fields read by the client | `id`, `role` (`admin` \| `user`), `name`, `email`, `exp` |
| Logout | `POST /user/logout`, then the token is removed locally |

Some calls send `headers: token ? { token } : {}`, so they can go out **without** a token
(product list, categories, reviews, insights). The backend must not rely on the client for this.

### Response envelope

Every endpoint the client reads uses:

```json
{ "success": true, "message": "optional human text", "data": <payload> }
```

Errors arrive in **two different ways**, and the client handles both:

- HTTP 2xx with `{ "success": false, "message": "..." }`
- HTTP 4xx/5xx with `{ "message": "..." }` (read from `error.response.data.message`)

### Roles

| Role | Panel access |
| --- | --- |
| `admin` | Everything; only admins can sign in to the panel |
| `user` | Storefront customer; can be created and edited from the Users page |

The client hides UI by role, but it does not guard routes. **Every role check must be enforced by
the backend.**

---

## 2. Endpoint index

| # | Method | Path | Auth | Role (expected) | Called from |
| --- | --- | --- | --- | --- | --- |
| 1 | POST | `/user/admin` | – | public (admin login) | `components/Login.jsx` |
| 2 | POST | `/user/2fa/verify-login` | tempToken in body | public | `components/Login.jsx` |
| 3 | POST | `/user/logout` | token | any | `context/AdminAuthContext.jsx` |
| 4 | GET | `/user/2fa/status` | token | any | `app/security`, `app/dashboard` |
| 5 | POST | `/user/2fa/setup` | token | any | `app/security` |
| 6 | POST | `/user/2fa/verify-setup` | token | any | `app/security` |
| 7 | POST | `/user/2fa/disable` | token | any | `app/security` |
| 8 | POST | `/user/2fa/regenerate-backup-codes` | token | any | `app/security` |
| 9 | GET | `/user/all` | token | admin | `app/users` |
| 10 | POST | `/user/create` | token | admin | `app/users` |
| 11 | POST | `/user/update-user` | token | admin | `app/users` |
| 12 | POST | `/user/delete` | token | admin | `app/users` |
| 13 | GET | `/product/list` | optional | any | `app/list`, `app/dashboard` |
| 14 | POST | `/product/add` | token | admin | `app/add` |
| 15 | POST | `/product/update` | token | admin | `app/list` |
| 16 | POST | `/product/remove` | token | admin | `app/list` |
| 17 | GET | `/product/insights/:id` | optional | admin | – (no longer called by the admin; product analytics are the marketing report, 17d) |
| 17d | GET | `/product/:id/marketing?range=` | token | admin | `app/product-dashboard/[id]/marketing` |
| 17a | GET | `/product/bulk-export` | token | admin | `components/products/ProductExportButton` |
| 17b | GET | `/product/bulk-template` | token | admin | `components/products/ProductImportModal` (from `app/dashboard`) |
| 17c | POST | `/product/bulk-upload` | token | admin | `components/products/ProductImportModal` (from `app/dashboard`) |
| 18 | GET | `/category` | – | public | `app/add`, `app/list`, `app/categories` |
| 19 | POST | `/category` | optional | admin ⚠ verify | `components/CategoryModal.jsx` |
| 20 | PUT | `/category/:id` | optional | admin ⚠ verify | `components/CategoryModal.jsx` |
| 21 | DELETE | `/category/:id` | token | admin ⚠ verify | `app/categories` |
| 22 | GET | `/order/list` | token | admin | `app/orders`, `app/dashboard` |
| 23 | GET/POST | `/order/dashboard` | token | admin | `app/dashboard`, `app/orders` (revenue KPI) |
| 24 | POST | `/order/status` | token | admin | `app/orders`, `app/dashboard` |
| 25 | POST | `/order/delete` | token | admin | `app/orders` |
| 26 | GET | `/review/admin/list` | optional | admin | `app/reviews`, `app/dashboard` |
| 27 | POST | `/review/admin/update-status` | optional | admin | `app/reviews` |
| 28 | POST | `/review/delete` | optional | admin | `app/reviews` |
| 29 | DELETE | `/review/:id` | optional | admin | – (no longer called by the admin; reviews are deleted from `app/reviews`, 28) |
| 30 | GET | `/payment/list` | token | admin | `app/transactions` |

There is no refund endpoint: refunds are issued from the Razorpay dashboard. The panels link to it.

All paths are relative to `/api/v1`.

---

## 3. Auth & session

### 3.1 `POST /user/admin`: login

**Body:** `{ email, password }`

**Response `data` is polymorphic:**

| Case | `data` |
| --- | --- |
| No 2FA | JWT string |
| 2FA enabled | `{ requires2FA: true, tempToken: string }` |

### 3.2 `POST /user/2fa/verify-login`

Completes a 2FA login. No `token` header.

**Body**

| Field | Type | Notes |
| --- | --- | --- |
| `tempToken` | string | from 3.1 |
| `code` | string | 6-digit TOTP or a backup code |
| `isBackupCode` | boolean | |

**Response `data`:** JWT string.

### 3.3 `POST /user/logout`

**Headers:** `token`. **Body:** `{}`. The response is ignored; the client logs out locally whatever the result.
⚠ verify whether the backend blocklists the token. If it does, every authenticated request pays for a
blocklist lookup.

---

## 4. Two-factor authentication

All endpoints need the `token` header and act on the signed-in user.

| Endpoint | Body | Response `data` read by client |
| --- | --- | --- |
| `GET /user/2fa/status` | – | `{ twoFactorEnabled: bool, remainingBackupCodes: number, user: {…account details} }` |
| `POST /user/2fa/setup` | `{}` | `{ qrCode: string (data URL), manualEntryKey: string }` |
| `POST /user/2fa/verify-setup` | `{ code }` | `{ backupCodes: string[] }` and `message` |
| `POST /user/2fa/disable` | `{ password, code }`: either one may be empty | – |
| `POST /user/2fa/regenerate-backup-codes` | `{ code }` | `{ backupCodes: string[] }` and `message` |

The dashboard also calls `GET /user/2fa/status` on every load, just to show a "2FA disabled" warning.

---

## 5. Users (admin only)

### 5.1 `GET /user/all`

**Query**

| Param | Values | Notes |
| --- | --- | --- |
| `role` | `admin` \| `user` | omitted when "all" |
| `search` | string | free text. **Fires on every keystroke** (no debounce in the client) |

**Response `data`:** `{ users: User[] }`. No pagination.

### 5.2 `POST /user/create`

**Body:** `{ name, email, password, role, phone }`

### 5.3 `POST /user/update-user`

**Body:** `{ userId, role, name, phone }`: always sends every field.

### 5.4 `POST /user/delete`

**Body:** `{ userId }`. The client blocks an admin from deleting themselves; ⚠ verify the backend also blocks it.

---

## 6. Products

### 6.1 `GET /product/list`

**Headers:** `token` (optional). **Query:** none.

**Response `data`:** `Product[]`, the **entire catalog**, unpaginated.

The client then filters, searches, sorts and computes counts (low stock, on sale, bestseller)
in the browser.

### 6.2 `POST /product/add`: `multipart/form-data`

| Field | Encoding | Notes |
| --- | --- | --- |
| `name`, `description` | text | |
| `price` | text → number | |
| `discount` | text → number | percentage, 0–100 |
| `stock` | text → number | default 50 |
| `category` | text | category **name**, not id. Can be free text (`__custom__` option) |
| `subCategory` | text | name, defaults to `"General"` |
| `bestseller` | `"true"`/`"false"` | |
| `attributes` | JSON string | `[{ name, values: string[] }]` |
| `sizes` | JSON string | legacy: copied from the `Size`/`Sizes` attribute |
| `variantImages` | JSON string | `[{ attribute, value, image: "upload:image1" }]`. The backend resolves `upload:<slot>` to the Cloudinary URL |
| `variantPrices` | JSON string | `[{ attribute, value, priceDelta: number }]`. Legacy: the forms no longer send it |
| `variants` | JSON | `[{ options: [{ name, value }], label, sku, price, stock, images: string[] }]`: one per combination on sale, each with its own price, stock, SKU and photos (picked from `images`). Built by `src/lib/variants.ts`. With variants, `price` is only the default and `stock` is derived |
| `images` | URL list | any number, uploaded first through `POST /upload/images` (sent in batches of 4); at least one required (client check). The first is the cover |

### 6.3 `POST /product/update`: `multipart/form-data`

Same fields as **add**, plus:

| Field | Notes |
| --- | --- |
| `id` | product id (in the body, not the URL) |
| `existingImages` | JSON string of current image URLs to keep |
| `images` | the full ordered URL list (kept + newly uploaded). The edit page (`app/list/edit/[id]`) allows any number of images, removal and reordering |
| `variantImages[].image` | an existing URL or `upload:<slot>` |

The edit page omits `variants` for a product that still uses per-option pricing until the admin clicks
"Set up variants", so its stored `variantPrices` / `variantImages` are kept.

### 6.4 `POST /product/remove`

**Body:** `{ id }`

### 6.5 `GET /product/insights/:id`

**Response `data`**

```text
product    { name, description, price, discount, category, subCategory, image[], sizes,
             attributes, sizeStock, stock, bestseller, date }
sales      { totalRevenue, totalOrders, totalUnitsOrdered, potentialRevenue,
             statusBreakdown, paymentBreakdown, sizeBreakdown, recentOrders[] }
inventory  { currentStock, stockStatus, sellThroughRate, sizeStock }
reviews    { items: Review[],
             stats: { averageRating, totalReviews, breakdown, breakdownPercentages } }
```

### 6.7 `GET /product/:id/marketing?range=7d|30d|90d|12m|all`

The marketing analysis report page (`/product-dashboard/[id]/marketing`, linked from the product dashboard and
the product insights modal). One request per product and range: the backend runs one aggregation over the
orders that contain the product, plus a few small queries in parallel, and caches the result for 60 s
(`&refresh=1` skips the cache). The page keeps each range in memory for 60 s and fetches a range when its
button is hovered, so switching ranges is instant. Field reference: backend `docs/API.md`; types in
`src/types/marketing.ts`; recommendation rules in `src/lib/marketingReport.ts`.

### 6.6 CSV export and import

Called from `lib/productCsvApi.ts`; the report types are in `lib/productCsv.ts`. The column reference is in the backend's `docs/API.md`.

| Route | Notes |
| --- | --- |
| `GET /product/bulk-export` | The Products page's **Export** button. Downloads every product in the import format, with `productId` and `version`. `?category=<name>` when a category filter is active and the admin picks "Only <category>". Headers `X-Export-Count` and `X-Export-Skipped` drive the toast |
| `GET /product/bulk-template` | **Download template** in the import dialog. The dialog opens from the Dashboard's **Bulk upload** button, from `/dashboard?import=1`, or from ⌘K → "Import Products from CSV" |
| `POST /product/bulk-upload` | `multipart/form-data`, field `file`; query `dryRun`, `createCategories`. The import dialog always sends a dry run first and shows the report (created / updated / unchanged / skipped). Only a confirm sends `dryRun=false`. **400** with `errors[]` (`{ rows, product, message }`) means nothing was imported, and the rows are listed. **409** means a product changed during the import: export again |

The upload is all or nothing. Rows with a `productId` update that product, but they are refused if it changed after the export. Limits: 2 MB and 2000 rows, which the dialog also checks before sending.

---

## 7. Categories

The only resource that already uses REST-style routes.

| Endpoint | Body | Notes |
| --- | --- | --- |
| `GET /category` | – | Returns **all** categories and subcategories in one flat array. The client splits them by `parentCategory` |
| `POST /category` | `{ name, slug, parentCategory: id \| null, emoji, description, image }` | `image` is a URL string |
| `PUT /category/:id` | same as POST | full replace |
| `DELETE /category/:id` | – | The client shows the backend's message for longer, which suggests it can refuse (e.g. category in use). ⚠ verify |

**Response `data`:** `Category` (create/update) or `Category[]` (list).

---

## 8. Orders & dashboard analytics

### 8.1 `GET /order/list`

Query `status`, `paymentStatus`, `search`, `from`, `to`, `page`, `limit` (max 100). `data` is the page
of `Order[]` (with `payments` and `items[].productId` populated), paging info in `pagination`.

`app/orders` uses saved views that map to `status` + `paymentStatus` (e.g. "To fulfil" = `Placed`,
"Awaiting payment" = `Pending` + `Unpaid`) and asks for `limit=1` per view to get exact counts. `search` matches the full Razorpay order
id, the start of an older `ORD-` number, the exact checkout email or phone, or the order `_id`.

### 8.2 `POST /order/dashboard`

Read as POST, body `{}`.

**Response `data` fields read:** `monthlySales: [{ _id: "<month label>", revenue, orders }]`, `totalUsers`.
No date-range parameter, so everything else on the dashboard comes from 8.1.

### 8.3 `POST /order/status`

**Body:** `{ orderId, status, reason }`. `reason` is required when `status` is `Cancelled` (the backend
returns `400` without one).

`status` is one of:

```
"Placed" | "Processing" | "Shipped" | "Delivered" | "Cancelled"
```

`Pending` (awaiting payment) is set only by checkout, and payment moves the order to `Placed`. The backend
enforces the moves (`409` otherwise), mirrored in `src/lib/orderRules.ts`: Placed, Processing and Shipped can be set
to one another (forward, or back to correct a mistake) or to Delivered, or Cancelled from any stage before
Delivered; Delivered and Cancelled are final. Paid orders
must be refunded in the Razorpay dashboard before they can be cancelled; unpaid online orders can only be
cancelled. The client writes the returned status to both `status` and `fulfillmentStatus` locally.

### 8.4 `POST /order/delete`

**Body:** `{ orderId }`: a hard delete of an order. ⚠ verify the role. Consider cancel/archive instead,
because deleting an order breaks the payment ledger and refunds.

---

## 9. Reviews

### 9.1 `GET /review/admin/list`

**Query**

| Param | Values |
| --- | --- |
| `status` | `all` \| `pending` \| `approved` \| `rejected` |
| `search` | string (no debounce in the client) |

**Response `data`:** `{ reviews: Review[], counts: { pending, approved, rejected, … } }`

The dashboard calls this with `status=pending` and reads only `counts.pending`, so it downloads
every pending review just to get one number.

### 9.2 `POST /review/admin/update-status`

**Body:** `{ reviewId, status }`. `status` can also be `pending` (used by the "Undo" button).

### 9.3 `POST /review/delete` and 9.4 `DELETE /review/:id`

**Two endpoints for the same action.**

- `POST /review/delete`: body `{ reviewId }` (reviews page)
- `DELETE /review/:id` (product insights modal and page)

The README mentions approve/reject **email action links**. Those are served by the backend directly
and are not called from this app. ⚠ verify they have expiring, single-use tokens.

---

## 10. Payments

The backend contract is `forever-backend/docs/API.md` §3.8; this section only notes how the panel uses it.

### 10.1 `GET /payment/list`

Query `status` (`Initiated`, `Success`, `Failed`, `Refunded`), `provider`, `search`, `page`, `limit` (max 100).

**Response `data`:** `{ payments: Payment[], stats: { totalTransactions, totalSuccessAmount, successCount,
failedCount, initiatedCount } }` plus `pagination`. `stats` follows the provider filter but ignores
status and search, so the KPI cards are ledger-wide.

`search` matches the Razorpay order id (partial), the paying or any attempted payment id (exact), or
the payment / order `_id`.

### 10.2 Refunds

There is no refund API. Paid orders can't be cancelled from the panel; refund in the Razorpay
dashboard first. Flag `order.requiresRefund` (paid after cancellation) and `payment.extraPaymentIds`
(paid twice): both need a refund in Razorpay.

---

## 11. Data models (as observed)

Only the fields the client reads. Fields marked *legacy* show that two schemas are in use.

### Order

Defined in `src/types/order.ts`. What the customer supplies at checkout: `items[]` (product, option /
`size`, `quantity`), `shippingAddress { firstName, lastName, email, phone, street, city, state, zipcode,
country }` and `notes`. Everything else is set by the server: prices (`priceAtTimeOfPurchase`,
`subTotal`, `shippingCost`, `grandTotal`; `taxAmount` and `discountAmount` are currently always 0),
`razorpayOrderId`, `fulfillmentStatus`, `paymentStatus` (`Unpaid` / `Paid`), `reservationExpiresAt`
(payment window), `cancelledBy` / `cancelledAt` / `cancellationReason`, `deliveredAt`, `requiresRefund`,
`stockReleased`, and the populated `payments[]`. *Legacy* duplicates: `amount`, `status`, `payment`,
`address`, `date`.

### Product

`_id, name, description, price, discount (%), stock, sizeStock, category (name), subCategory (name),
bestseller, image: string[], sizes: string[] (legacy), attributes: [{name, values[]}],
variantImages: [{attribute, value, image}], variantPrices: [{attribute, value, priceDelta}],
variants: [{options: [{name, value}], label, sku, price, stock, images[]}], date`. With variants, `price` is the
cheapest variant price and `stock` their total.

### Category

`_id, name, slug, parentCategory (id | null), parentName, emoji, description, image`

### Review

`_id, productId, userId { email }, userName, rating, title, comment, status (pending|approved|rejected),
isApproved (legacy bool, duplicates status), approvedAt, verifiedPurchase, createdAt`

### User

`_id, name, email, role, phone, twoFactorEnabled`

### Payment

Defined in `src/types/transaction.ts`: one record per Razorpay order. `razorpayOrderId`,
`razorpayPaymentId` (null until paid), `paymentMethod` (null until paid), `amount` / `amountPaise`,
`status`, `attempts[]` (each with Razorpay's `errorDescription`, `errorReason`, `errorSource`,
`errorStep`, `errorCode`), `failedAttempts`, `succeededOnAttempt`, `extraPaymentIds`, `errorMessage`,
`lastReconciledAt`. `transactionId` and `gatewayResponse` are never returned.

---

## 12. Problems that block scaling

Ordered by impact.

### P1: Data volume

1. **No pagination on any list.** `product/list`, `order/list`, `user/all`, `review/admin/list` and
   `payment/list` all return every record. Response size, memory use and query time grow without limit.
2. **Analytics are computed in the browser.** The dashboard downloads every order and every product
   to work out KPIs, period comparisons and low-stock alerts. Move this to the server as aggregations
   over `createdAt` with a date range.
3. **The dashboard makes 5 requests per load** (orders, stats, products, 2FA status, pending reviews).
   Four of them exist only to compute numbers. One `GET /analytics/overview?from&to` would replace them.
4. **Search runs on every keystroke** (users, reviews) with no debounce. Free-text search also needs
   an index (text index or Atlas Search) or it becomes a full collection scan.

### P1: Correctness and security under load

5. **Role checks are only hidden in the client** (users page, sidebar). They belong in backend
   middleware.
6. **Restock is a read-modify-write of the whole product.** Concurrent edits lose updates, and fields
   missing from the request may be wiped. Use an atomic `$inc` on a dedicated stock endpoint.
7. **Refunds have no idempotency.** Add an `Idempotency-Key` header, store the key, and reject repeats.
8. **Orders can be hard-deleted**, which leaves payments and refunds orphaned.
9. **No order status state machine.** Any status can be set from any status.

### P2: API design (consistency and maintainability)

10. **RPC-style verbs in paths, with ids in the body**: `/product/update`, `/product/remove`,
    `/user/update-user`, `/user/delete`, `/order/delete`, `/review/admin/update-status`. This makes
    per-resource caching, rate limits, logging and authorization middleware harder.
11. **Reads sent as POST** (`/order/list`, `/order/dashboard`), so they can't be cached and can't use ETags.
12. **Duplicate endpoints**: two ways to delete a review.
13. **Inconsistent id names**: `id`, `orderId`, `userId`, `reviewId`, `paymentId`.
14. **Mixed REST styles**: categories are REST (`PUT /category/:id`) and everything else is RPC.
    Collection names are singular (`/product`, `/order`).
15. **Polymorphic login response**: `data` is either a string or `{ requires2FA, tempToken }`.
16. **Error semantics**: some failures return HTTP 200 with `success:false`. Use real status codes
    plus a machine-readable `code`.
17. **Legacy duplicate fields** on orders and reviews (`status`/`fulfillmentStatus`,
    `amount`/`grandTotal`, `address`/`shippingAddress`, `date`/`createdAt`, `payment`/`paymentStatus`,
    `isApproved`/`status`). Every reader has to check both.
18. **Products reference categories by name.** Renaming a category orphans its products, and the
    add form allows free-text categories that are not in the categories collection.
19. **Stringly-typed multipart**: arrays sent as JSON strings and booleans as `"true"`. These need
    server-side parsing and validation (zod/Joi) in one place.
20. **Images go through the API server** as multipart. Signed direct-to-Cloudinary uploads take
    that bandwidth and CPU off the API.

### P3: Auth

21. Custom `token` header instead of `Authorization: Bearer`, which most proxies, APM tools and API
    gateways expect.
22. A long-lived JWT in `localStorage`, with no refresh token or rotation. An httpOnly refresh cookie
    plus a short-lived access token is the scalable pattern, and makes server-side revocation cheap.
23. The client decodes the JWT with `atob`, which does not handle base64url (`-`, `_`). Some valid
    tokens fail to decode, and then `adminUser` is `null`.

---

## 13. Proposed v2 route map

Conventions: plural nouns, ids in the path, `GET` for reads, `PATCH` for partial updates,
`Authorization: Bearer`, cursor pagination, and one error format.

**List query contract** (all collection `GET`s):

```
?limit=25&cursor=<opaque>&sort=-createdAt&q=<search>&<filters>
→ { data: [...], page: { nextCursor, hasMore }, meta?: { counts } }
```

**Error contract:**

```json
{ "error": { "code": "PRODUCT_NOT_FOUND", "message": "…", "details": [] } }
```

| Current (v1) | Proposed (v2) | Notes |
| --- | --- | --- |
| `POST /user/admin` | `POST /auth/login` | always returns `{ accessToken }` or `{ challenge: "2fa", challengeToken }` |
| `POST /user/2fa/verify-login` | `POST /auth/login/2fa` | |
| `POST /user/logout` | `POST /auth/logout` | revokes the refresh token |
| – | `POST /auth/refresh` | new: httpOnly refresh cookie |
| `GET /user/2fa/status` | `GET /me/2fa` | |
| `POST /user/2fa/setup` | `POST /me/2fa/setup` | |
| `POST /user/2fa/verify-setup` | `POST /me/2fa/enable` | |
| `POST /user/2fa/disable` | `DELETE /me/2fa` | body: `{ password \| code }` |
| `POST /user/2fa/regenerate-backup-codes` | `POST /me/2fa/backup-codes` | |
| `GET /user/all` | `GET /users?role&q&limit&cursor` | |
| `POST /user/create` | `POST /users` | |
| `POST /user/update-user` | `PATCH /users/:id` | send only the changed fields |
| `POST /user/delete` | `DELETE /users/:id` | soft delete |
| `GET /product/list` | `GET /products?q&categoryId&stock=low&onSale&bestseller&sort&limit&cursor` | server-side filtering and sorting |
| – | `GET /products/:id` | new: the edit form currently reuses list data |
| – | `GET /products/facets` | new: counts for the quick-view tabs (low / sale / bestseller) |
| `POST /product/add` | `POST /products` | JSON body; images are already-uploaded URLs |
| `POST /product/update` | `PATCH /products/:id` | partial update |
| (restock via update) | `POST /products/:id/stock-adjustments` | `{ delta, reason }` → atomic `$inc`, audit trail |
| `POST /product/remove` | `DELETE /products/:id` | soft delete (orders reference products) |
| `GET /product/insights/:id` | `GET /products/:id/insights?from&to` | |
| – | `POST /uploads/signature` | new: signed Cloudinary direct upload |
| `GET /category` | `GET /categories?tree=true` | cacheable (`Cache-Control`, ETag) |
| `POST /category` | `POST /categories` | |
| `PUT /category/:id` | `PATCH /categories/:id` | |
| `DELETE /category/:id` | `DELETE /categories/:id` | `409` if in use |
| `POST /order/list` | `GET /orders?status&from&to&q&limit&cursor` | |
| – | `GET /orders/:id` | new: for the order drawer |
| `POST /order/status` | `PATCH /orders/:id/status` | state machine enforced; `409` on an invalid transition |
| `POST /order/delete` | `POST /orders/:id/cancel` | no hard delete |
| `POST /order/dashboard` | `GET /analytics/overview?from&to&compare=previous` | KPIs + previous period in one call |
| – | `GET /analytics/sales?from&to&interval=day\|week\|month` | chart series |
| – | `GET /analytics/attention` | low stock, pending orders, pending reviews, 2FA flag |
| `GET /review/admin/list` | `GET /reviews?status&productId&q&limit&cursor` | counts in `meta.counts` |
| `POST /review/admin/update-status` | `PATCH /reviews/:id` | `{ status }` |
| `POST /review/delete` + `DELETE /review/:id` | `DELETE /reviews/:id` | one endpoint |
| `GET /payment/list` | `GET /payments?status&from&to&q&limit&cursor` | |
| – | `GET /payments/summary?from&to` | the current `stats` block |
| `POST /payment/refund` | `POST /payments/:id/refunds` | `Idempotency-Key` header; body `{ amount, reason }` |

### Backend changes the v2 routes depend on

- **Indexes:** `orders { createdAt: -1 }`, `orders { fulfillmentStatus: 1, createdAt: -1 }`,
  `products { createdAt: -1 }`, `products { categoryId: 1 }`, `products { stock: 1 }`,
  `reviews { status: 1, createdAt: -1 }`, `reviews { productId: 1 }`, `payments { createdAt: -1 }`,
  plus text indexes for `q`.
- **Middleware order:** auth → role →
  validation (one schema per route) → handler.
- **Rate limits** on `/auth/*` and `/me/2fa/*`, and stricter ones on refunds.
- **Data migration:** backfill `fulfillmentStatus`, `grandTotal`, `shippingAddress`, `createdAt`,
  `paymentStatus` and review `status`, then drop the legacy fields. Replace `product.category`
  (name) with `categoryId`.
- **Caching:** categories and analytics overview (short TTL, keyed by range).

---

## 14. Migration plan

1. **Backend: add v2 next to v1.** Mount `/api/v2` and keep `/api/v1` working. Share services
   between them so only the controllers differ.
2. **Admin: add one API client.** Create `src/lib/api.js` (an axios instance with `baseURL`, auth
   header, a 401 → refresh/logout interceptor and error normalisation). Replace the scattered
   `axios.*` calls one page at a time.
3. **Move the heaviest pages first:** dashboard (analytics endpoints), then orders and products
   (pagination), then transactions (drop the fake fallback).
4. **Fix the risky writes:** stock adjustments, refund idempotency, order cancel instead of delete.
5. **Backfill data and drop the legacy fields** once no client reads them.
6. **Deprecate v1:** log v1 usage per route, then remove it once the storefront (`forever-frontend`)
   has migrated too. The storefront shares many of these routes and is **not covered by this document**.
