# AURENZA — Fine Jewellery E-Commerce Platform

A full-stack MERN e-commerce storefront and operations platform for **AURENZA** (Lahore, Pakistan), priced in **PKR** with Cash on Delivery, Bank Transfer, EasyPaisa, and JazzCash support. Includes a **Quiet Luxury** storefront, client-side **Virtual Try-On** powered by MediaPipe, an **AI Atelier Concierge ("Auri")** powered by Gemini, a custom **Bundle Builder**, guest checkout & order tracking, and a role-based **Admin Panel**.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Design System](#design-system)
- [Storefront Features & Routes](#storefront-features--routes)
- [Virtual Try-On Engine](#virtual-try-on-engine)
- [AI Concierge ("Auri")](#ai-concierge-auri)
- [Admin Panel & RBAC](#admin-panel--rbac)
- [Backend Architecture & API Routes](#backend-architecture--api-routes)
- [Database Models & Offline Fallback](#database-models--offline-fallback)
- [Security & Rate Limiting](#security--rate-limiting)
- [Performance Optimizations](#performance-optimizations)
- [Environment Variables](#environment-variables)
- [Getting Started & Scripts](#getting-started--scripts)
- [Testing & Verification](#testing--verification)
- [Notes & Legacy Artifacts](#notes--legacy-artifacts)

---

## Tech Stack

### Monorepo
- **Package Manager**: npm workspaces (`aurenza-ecommerce` v1.0.0)
- **Root dependencies**: `@google/genai ^3.9.0`, `recharts 2.15.3`

### Frontend (`aurenza-frontend`, ESM)
- **Core**: React `^18.3.1`, React DOM `^18.3.1`, React Router `^7.18.3`, Vite `^5.4.20`
- **Styling & Motion**: Tailwind CSS `^3.4.7`, PostCSS `^8.4.40`, Autoprefixer `^10.4.19`, Framer Motion `^11.3.19`, Lucide React `^1.91.0` (1.5px stroke), React Icons `^5.2.1`
- **Data & UI**: Axios `^1.7.2`, React Hot Toast `^2.4.1`, Recharts `2.15.3`
- **Computer Vision**: `@mediapipe/tasks-vision ^0.10.14` (browser WASM)
- **Typography**: `Playfair Display` (headings) and `Jost` (body/UI) via non-blocking Google Fonts (`@fontsource/cormorant-garamond` and `@fontsource/outfit` remain in `package.json` from an earlier design)

### Backend (`aurenza-backend`, CommonJS)
- **Server**: Express `^4.19.2`, Morgan `^1.10.0`, CORS `^2.8.5`, `express-async-handler ^1.2.0`
- **Database**: Mongoose `^8.5.0` (MongoDB) with in-memory offline fallback when `MONGODB_URI` is unset/unreachable
- **Auth & Security**: `bcryptjs ^2.4.3`, `jsonwebtoken ^9.0.2`, custom CSRF origin guard, sanitizer, and rate limiter
- **Media & Email**: Multer `^2.4.0` (memory storage), Cloudinary `^2.11.0` (`uploader.upload_stream`), Nodemailer `^6.9.14`
- **AI**: `@google/genai ^3.9.0` (`gemini-4-hydrogen`); `@anthropic-ai/sdk ^0.27.0` is still listed in `package.json`
- **Utilities & Dev**: `dotenv ^16.6.1`, `uuid ^11.1.1`, `nodemon ^3.1.4`, `mongodb-memory-server ^10.1.4`

---

## Project Structure

```text
.
├── package.json                  # npm workspace root scripts
├── .env.example                  # All 35 environment variable definitions
├── metadata.json                 # App metadata (Aurenza)
├── aurenza-frontend/
│   ├── index.html                # Entry HTML, preloaded hero & trimmed fonts
│   ├── vite.config.js            # Build chunks, es2020 target, auto-backend proxy plugin
│   ├── public/
│   │   ├── assets/               # Compressed product/editorial JPGs & WebP tiles
│   │   └── virtual-tryon/        # Local Virtual Try-On assets / WASM support
│   ├── scripts/
│   │   └── contrast.mjs          # Automated WCAG AA contrast checker
│   ├── tests/
│   │   ├── normalizeApiList.test.js
│   │   ├── tryOnMath.test.js
│   │   └── standaloneTryOnMath.test.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx               # All storefront & admin routes
│       ├── styles/tokens.css     # Quiet Luxury CSS design tokens
│       ├── context/              # Auth, Cart, Currency, StoreConfig, Theme
│       ├── components/
│       │   ├── Navbar.jsx        # Announcement bar, header, mega menu, mobile drawer & bottom nav
│       │   ├── Footer.jsx        # 4-col desktop / accordion mobile + newsletter
│       │   ├── AtelierAgentDrawer.jsx / AtelierAgentPanel.jsx
│       │   ├── ProductCard.jsx   # Memoized 4:5 card with deferred hover & QuickView
│       │   ├── Lightstage.jsx    # PDP zoom gallery
│       │   ├── SizeGuideModal.jsx
│       │   ├── ProtectedRoute.jsx / AdminRoute.jsx
│       │   ├── PageLoader.jsx    # Non-blocking no-op loader
│       │   ├── ui/Primitives.jsx # Shared design-system primitives
│       │   ├── lookbook/
│       │   └── admin/products/
│       ├── pages/                # Storefront pages + admin/* pages
│       └── utils/                # Try-on engine/math, API SWR cache, formatters, tests
└── aurenza-backend/
    ├── tests/                    # admin-permissions, agent, hero, integration, security-and-email
    └── src/
        ├── server.js             # Production/unified Express server + static SPA serving
        ├── devServer.js          # Dev server entry (port 5000 via nodemon)
        ├── config/               # db.js, validateEnv.js
        ├── middleware/           # admin.js (RBAC), rateLimit.js, security/CSRF
        ├── models/               # 20 Mongoose schemas
        ├── controllers/          # Request handlers (ai, bundle, payment, product, etc.)
        ├── routes/               # 19 Express route modules
        └── utils/                # geminiClient, agentTools, seedData, offline* stores
```

---

## Design System

Defined in `aurenza-frontend/src/styles/tokens.css` and verified via `npm run contrast --workspace=aurenza-frontend` (all 16 checked pairs pass WCAG AA `>= 4.5:1`, minimum `4.71:1`).

- **Palette**:
  - Deep Emerald (primary/dark): `#123A2E`
  - Ivory (background): `#FBF8F3`
  - Warm Blush (alt sections): `#F6EBE5`
  - Rose-Gold (accent): `#C98B6B`
  - Champagne (highlight): `#E8D3B0`
  - Ink (text): `#1E1B18`
  - Muted (secondary text): `#6F675F`
  - Line (borders): `#E9E1D8`
  - Success: `#2F7D5B`
  - Error: `#B4423A`
- **Typography**: `Playfair Display` for display/headings and hero prices; `Jost` for UI/body. Fluid `clamp()` headings; minimum 16px body (never below 14px).
- **Layout & Spacing**: 8px spacing scale (`4, 8, 16, 24, 32, 48, 64, 96, 128`), max container width `1280px` (`1440px` cap on `2xl`).
- **Radius**: `12px` cards, `16px` images, `999px` pills/buttons.
- **Icons & Motion**: Lucide icons (`1.5px` stroke, zero UI emojis), subtle ease-out transitions respecting `prefers-reduced-motion`, skeleton/blur-up image loading.
- **Shared Primitives (`src/components/ui/Primitives.jsx`)**: `Page`, `PageHeader`, `SectionReveal`, `Button`, `Badge`, `Input`, `Card`, `Modal`, `Drawer`, `BlurImage`, `AnimatedPrice`, `ProductGridSkeleton`, `EmptyState`.

---

## Storefront Features & Routes

### Public Routes
| Path | Page | Notes |
| --- | --- | --- |
| `/` | `Home` | Editorial hero, trust strip, collections, featured pieces |
| `/lookbook` | `LookbookHero` | Visual campaign showcase |
| `/collections` | `Collections` | Filtered catalogue browsing |
| `/product/:slug` | `ProductDetail` | Lazy-loaded PDP with `Lightstage` zoom gallery, `SizeGuideModal` (Necklaces 14"–20", Bangles 2.2–2.8, Rings US 6–9) |
| `/build-your-bundle` | `BuildYourBundle` | Tiered discounts: **2 items = 5% off**, **3 items = 10% off**, **5 items = 15% off** |
| `/combos` | `Combos` | Curated jewellery sets & offers |
| `/try-on` | `VirtualTryOn` | Client-side MediaPipe try-on studio |
| `/cart` | `Cart` | Bag view with packaging & gift options |
| `/checkout` | `Checkout` | Guest or signed-in checkout (COD, Bank Transfer, EasyPaisa, JazzCash); floating chat widget hidden here with inline link |
| `/track-order` | `TrackOrder` | Public order tracking |
| `/wishlist` | `Wishlist` | Saved pieces |
| `/login`, `/signup`, `/reset-password` | Auth pages | Account authentication & recovery |

### Protected Customer Routes
| Path | Page |
| --- | --- |
| `/orders` | `OrderHistory` |
| `/account` | `CustomerDashboard` |

*(Any unknown path `*` redirects to `/`.)*

### Global State Contexts (`src/context/`)
- **`AuthContext`**: Session authentication and role state (memoized).
- **`CartContext`**: Guest `localStorage` cart with automatic server merge on sign-in, gift options (`cotton_pouch` / `cedar_box` with `CEDAR_BOX_FEE = 450` PKR), gift note, and `hidePrice` flag.
- **`CurrencyContext`**: Currency formatting helpers.
- **`StoreConfigContext`**: SWR-cached storefront configuration from `/api/v1/content/store-config`.
- **`ThemeContext`**: Light/dark theme state (used by the admin shell).

### Navigation & Key UX Elements
- **Desktop Header**: Slim announcement bar, 4 primary links (`Collections`, `Bridal`, `Gift Box`, `Track Order`), mega menu, lazy `SearchOverlay`, Wishlist, Account, and lazy `BagDrawer`.
- **Mobile Navigation**: Hamburger slide-in drawer + 5-item bottom navigation bar (hidden on `/checkout`).
- **Unified Concierge Launcher**: Single `"Chat with us"` FAB (`AtelierAgentDrawer`) expanding into **Ask Auri AI** and **WhatsApp Concierge** (hidden on `/checkout` and `/try-on`).
- **Product Display**: `"Ring Artificial"` catalog label sanitized to `"Emerald Solitaire Ring"` in UI; memoized `ProductCard` with 4:5 aspect ratio and deferred hover image mounting.

---

## Virtual Try-On Engine

Implemented in `aurenza-frontend/src/utils/tryOnEngine.js`, `tryOnMath.js`, and `VirtualTryOn.jsx` using **`@mediapipe/tasks-vision@0.10.14`** WASM models (`FaceLandmarker`, `HandLandmarker`, `PoseLandmarker`). **All camera frames and uploaded photos stay local in the browser.**

- **Supported Categories**:
  - **Earrings**: Face landmark placement.
  - **Necklaces**: Pose shoulder-anchored placement with chin/shoulder lerp over `300ms`.
  - **Rings**: Base width computed as `knuckleSpan * 0.30` (distance between hand landmarks `5` and `17`), falling back to `segmentLength * 0.45` if unreliable. Final width scales with `widthMul * depthScale * userScale`. Supports bottom-back band clipping and configurable `{ anchorY, widthMul, rotationOffsetDeg, seatT }`.
  - **Bracelets / Bangles**: Wrist/limb span fitting via `detectLimbSpanOnCanvas`.
- **Image Processing**: `createJewelryCutoutCanvas` performs Lab chroma-weighted border background removal.
- **Diagnostics & Fallbacks**: Includes `drawFittedPiece`, `drawDebugLandmarks`, `getRenderedPieceMetrics`, and studio portrait/hand fallback landmarks.

> **Note:** Live webcam capture requires HTTPS (`https://`) or `http://localhost`.

---

## AI Concierge ("Auri")

Handled server-side by `aurenza-backend/src/controllers/aiController.js`, `src/utils/geminiClient.js`, and `src/utils/agentTools.js`.

- **Endpoint**: `POST /api/v1/ai/chat` (rate-limited to 35 requests / 10 min)
- **Model**: `gemini-4-hydrogen` via `@google/genai` (`GEMINI_API_KEY`)
- **6 Function-Calling Tools**:
  1. `search_products`
  2. `get_product_details`
  3. `get_combos_and_offers`
  4. `track_customer_order`
  5. `get_store_policies_and_help`
  6. `create_support_ticket`

---

## Admin Panel & RBAC

Located under `/admin` (`AdminLayout.jsx`), protected by `AdminRoute`:

- **Routes**:
  - `/admin/login`
  - `/admin` (redirects to `/admin/dashboard`)
  - `/admin/dashboard`
  - `/admin/products`
  - `/admin/categories`
  - `/admin/hero`
  - `/admin/orders`
  - `/admin/customers`
  - `/admin/inventory`
  - `/admin/operations`
- **User Roles**: `customer`, `admin`, `staff`
- **Granular Staff Permissions**:
  - `products.read`, `products.write`
  - `orders.read`, `orders.write`
  - `customers.read`, `customers.write`
  - `inventory.read`, `inventory.write`
  - `reviews.moderate`
  - `support.manage`
  - `content.manage`
  - `reports.read`

---

## Backend Architecture & API Routes

`aurenza-backend/src/server.js` serves both the API and the built `aurenza-frontend/dist` SPA, plus a `/health` check endpoint.

### All 19 Route Modules (`aurenza-backend/src/routes/`)
| Base Mount | Module | Purpose |
| --- | --- | --- |
| `/api/v1/auth` | `authRoutes.js` | Register, login, logout, session, password reset |
| `/api/v1/categories` | `categoryRoutes.js` | Category listing & management |
| `/api/v1/products` | `productRoutes.js` | Catalogue filtering, search, slug lookup |
| `/api/v1/cart` | `cartRoutes.js` | Authenticated cart CRUD & guest cart merge |
| `/api/v1/wishlist` | `wishlistRoutes.js` | Wishlist management |
| `/api/v1/bundles` | `bundleRoutes.js` | Custom bundle pricing (5% / 10% / 15% tiers) |
| `/api/v1/combos` | `comboRoutes.js` | Curated combos & offers |
| `/api/v1/orders` | `orderRoutes.js` | Guest orders, tracking, confirm, WhatsApp confirm, customer/admin orders, returns, status, refunds |
| `/api/v1/payments` | `paymentRoutes.js` | Bank transfer details, EasyPaisa, JazzCash, HMAC-SHA256 `webhook/:provider` with timestamp validation |
| `/api/v1/ai` | `aiRoutes.js` | `POST /chat` (Auri AI concierge) |
| `/api/v1/admin` | `adminRoutes.js` | Core admin dashboard & management |
| `/api/v1/admin/ops` | `adminOpsRoutes.js` | Payments, coupons, reviews, tickets, customizations, content, settings, store-config, inventory movements, restock alerts, analytics, orders CSV export, staff, audit logs, security, notifications, email outbox/test, newsletter |
| `/api/v1/customer` | `customerRoutes.js` | Password update, orders, cancel, wishlist, reviews, customizations, tickets/replies, notifications |
| `/api/v1/coupons` | `couponRoutes.js` | `POST /validate` |
| `/api/v1/reviews` | `reviewRoutes.js` | `GET /product/:id` |
| `/api/v1/content` | `contentRoutes.js` | `/` and `/store-config` |
| `/api/v1/newsletter` | `newsletterRoutes.js` | `POST /subscribe` |
| `/api/v1/upload` | `uploadRoutes.js` | Multer + Cloudinary upload, cutout, delete |
| `/api` | `heroRoutes.js` | `/hero`, `/admin/hero*`, `/admin/{products,categories,combos}/:id/hero` |

---

## Database Models & Offline Fallback

### 20 Mongoose Models (`aurenza-backend/src/models/`)
`AuditLog`, `Bundle`, `Cart`, `Category`, `Combo`, `Coupon`, `CustomizationRequest`, `EmailLog`, `InventoryMovement`, `NewsletterSubscriber`, `Notification`, `Order`, `Product`, `RestockAlert`, `Review`, `StoreContent`, `StoreSettings`, `SupportTicket`, `User`, `Wishlist`.

### Key Order Enums (`Order.js`)
- **Payment methods**: `easypaisa`, `jazzcash`, `bank_transfer`, `cod`
- **Payment statuses**: `pending`, `paid`, `failed`, `refunded`
- **Order statuses**: `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`, `returned`
- **Confirmation sources**: `none`, `email_button`, `whatsapp`, `admin_manual`, `customer_account`
- **Packaging**: `cotton_pouch`, `cedar_box`

### Offline In-Memory Fallback
With `mongoose.set('bufferCommands', false)`, when `MONGODB_URI` is missing or unreachable, `offlineCatalog.js`, `offlineAdminStore.js`, and `offlineOpsStore.js` serve in-memory data so the app remains navigable: **5 categories**, **12 products**, **6 combos**, reviews, guest order creation/tracking, coupons, dashboard stats, newsletter, and notifications.

---

## Security & Rate Limiting

- **HTTP Headers**: `X-Content-Type-Options`, `Referrer-Policy`, `COOP`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, and `HSTS` in production.
- **Request Protection**: CORS origin allowlist, `sanitizeRequestMiddleware`, `originCsrfGuard`, `1mb` JSON body limit, and HMAC-SHA256 webhook verification with timestamp checks (`WHATSAPP_WEBHOOK_SECRET` and provider keys).
- **JWT Fallback**: If `JWT_SECRET` is omitted, the server generates an ephemeral in-memory signing key per process (set a strong persistent secret in production).
- **Rate Limiting (`src/middleware/rateLimit.js`, process-local in-memory buckets)**:
  - `authLimiter`: 10 / 15 min
  - `apiLimiter`: 240 / 1 min
  - `trackLimiter`: 35 / 15 min
  - `orderLimiter`: 30 / 15 min
  - `newsletterLimiter`: 15 / 15 min
  - `aiLimiter`: 35 / 10 min

---

## Performance Optimizations

Initial home page transfer was reduced from **~5.0 MB** to **~973 KB** through:
- **Backend Compression & Caching**: Gzip compression for JSON APIs (`>= 1KB`), in-memory cached gzip for static assets (`1KB–4MB`), `no-store` for HTML & `/api/v1/content`, `public, max-age=30, stale-while-revalidate=180` for catalog GETs, `immutable` 7-day caching for hashed JS/CSS, and 1-day/7-day SWR for images/fonts.
- **Media Optimization**: Compressed JPGs (`public/assets` reduced `8.4M -> 2.5M`), WebP category/gallery tiles, preloaded hero image, `BlurImage` ref callback, and `.az-defer-paint` (`content-visibility: auto`).
- **Fonts**: Non-blocking, trimmed Google Fonts (`Playfair Display` + `Jost`).
- **Frontend Bundling & Code-Splitting**: Vite `target: 'es2020'`, `cssCodeSplit: true`, manual vendor chunks (`vendor-react`, `vendor-motion`, `vendor-icons`, `vendor-recharts`, `vendor-vision`), and lazy-loaded `ProductDetail`, `QuickViewModal`, `BagDrawer`, `SearchOverlay`, and `AtelierAgentPanel`.
- **Rendering & Data Fetching**: `React.memo(ProductCard)` with deferred hover image mount, memoized `StoreConfigContext`/`AuthContext`/`CartContext`, and `apiCache.js` (memory + `sessionStorage` SWR cache with request deduplication).

---

## Environment Variables

Defined in `/.env.example` (35 variables total):

### Core & Auth
| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development` / `production` |
| `PORT` | Server port (defaults to `3000` in `server.js`, `5000` in `devServer.js`) |
| `MONGODB_URI` | MongoDB connection string (falls back to in-memory catalog if omitted) |
| `JWT_SECRET` | Signing secret for JWTs (ephemeral key generated if omitted) |
| `JWT_EXPIRES_IN` | Token expiration duration |
| `COOKIE_SAME_SITE` | Cookie SameSite policy |
| `CLIENT_URL` | Storefront origin URL (CORS) |
| `ADMIN_CLIENT_URL` | Admin origin URL (CORS) |
| `VITE_API_BASE_URL` | Frontend API base URL |
| `LOW_STOCK_THRESHOLD` | Threshold for low-stock alerts |

### Admin Seed
| Variable | Purpose |
| --- | --- |
| `ADMIN_NAME` | Seeded admin display name |
| `ADMIN_EMAIL` | Seeded admin email |
| `ADMIN_PASSWORD` | Seeded admin password (**minimum 12 characters**) |

### AI
| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Required for active Auri AI concierge (`gemini-4-hydrogen`) |
| `ANTHROPIC_API_KEY` | Legacy/unused by active `/api/v1/ai/chat` route |

### Email (SMTP / Nodemailer)
| Variable | Purpose |
| --- | --- |
| `SMTP_HOST` | SMTP host |
| `SMTP_PORT` | SMTP port |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `EMAIL_FROM` | Default sender address |

### Media (Cloudinary)
| Variable | Purpose |
| --- | --- |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |

### Payments & Webhooks
| Variable | Purpose |
| --- | --- |
| `BANK_HBL_TITLE`, `BANK_HBL_ACCOUNT`, `BANK_HBL_IBAN` | HBL bank transfer details |
| `BANK_UBL_TITLE`, `BANK_UBL_ACCOUNT`, `BANK_UBL_IBAN` | UBL bank transfer details |
| `EASYPAISA_STORE_ID`, `EASYPAISA_HASH_KEY` | EasyPaisa merchant configuration |
| `JAZZCASH_MERCHANT_ID`, `JAZZCASH_PASSWORD`, `JAZZCASH_INTEGRITY_SALT` | JazzCash merchant configuration |
| `WHATSAPP_WEBHOOK_SECRET` | Secret for WhatsApp webhook verification |

### Optional Frontend Dev Flags (`vite.config.js`)
- `VITE_AUTO_BACKEND=false` — Disable auto-spawning the backend on port 5000 during Vite dev.
- `VITE_API_PROXY_TARGET` — Override the `/api` dev proxy target URL.

---

## Getting Started & Scripts

### Install
```bash
npm install
cp .env.example .env   # Fill in your values
```

### Root Workspace Scripts
```bash
npm run dev              # Builds frontend & starts backend + SPA on port 3000
npm run build            # Builds aurenza-frontend/dist
npm run build:frontend   # Alias for building the frontend
npm run start            # Starts aurenza-backend/src/server.js
npm run lint             # Syntax-checks backend server & core controllers
```

### Frontend Scripts (`aurenza-frontend`)
```bash
npm run dev --workspace=aurenza-frontend       # Vite dev server on :3000 (auto-spawns backend on :5000 & proxies /api)
npm run build --workspace=aurenza-frontend     # Production Vite build
npm run preview --workspace=aurenza-frontend   # Preview production build
npm run test --workspace=aurenza-frontend      # Runs node --test tests/*.test.js
npm run contrast --workspace=aurenza-frontend  # Verifies WCAG AA contrast ratios
```

### Backend Scripts (`aurenza-backend`)
```bash
npm run dev --workspace=aurenza-backend    # nodemon src/devServer.js (port 5000)
npm run start --workspace=aurenza-backend  # node src/server.js (default port 3000)
npm run seed --workspace=aurenza-backend   # Seeds admin (from ADMIN_EMAIL/ADMIN_PASSWORD), 5 categories, products, combos & settings
npm run check --workspace=aurenza-backend  # node --check on server & core controllers
npm run test --workspace=aurenza-backend   # Runs node --test tests/*.test.js
```

> **Windows `EADDRINUSE` tip (port 5000 already in use):** If `npm run dev` in `aurenza-backend` fails with `EADDRINUSE` on `:5000`, find and stop the lingering process (`netstat -ano | findstr :5000` then `taskkill /PID <PID> /F`), or check whether Vite's `aurenzaAutoBackendPlugin` already spawned it.

---

## Testing & Verification

- **Backend tests (`aurenza-backend/tests/`)**:
  - `admin-permissions.test.js`
  - `agent.test.js`
  - `hero.test.js`
  - `integration.test.js`
  - `security-and-email.test.js`
- **Frontend tests (`aurenza-frontend/tests/`)**:
  - `normalizeApiList.test.js`
  - `tryOnMath.test.js`
  - `standaloneTryOnMath.test.js`
- **Colocated frontend utility tests (`aurenza-frontend/src/utils/*.test.js`)**:
  - `adminAnalytics`, `apiCache`, `cataloguePlates`, `currency`, `giftFinder`, `motionPresets`, `storeConfigHelpers`, `tryOnMath`
- **Accessibility**: `npm run contrast --workspace=aurenza-frontend`

---

## Notes & Legacy Artifacts

- **Legacy artifacts still in repo**: `@anthropic-ai/sdk` / `ANTHROPIC_API_KEY`, `@fontsource/cormorant-garamond`, `@fontsource/outfit`, `WhatsAppButton.jsx`, `CursorGlow.jsx`, and `ThemeToggle.jsx` remain in the codebase from earlier iterations.
- **Payment gateways**: `paymentController.js` contains configurable/placeholder EasyPaisa and JazzCash endpoints plus manual bank transfer details—configure live merchant credentials before enabling real online charges.
- **Camera Try-On**: Requires HTTPS or `localhost` for live webcam access; uploaded image try-on works anywhere.
