# AURENZA — Full-Stack E-Commerce

React/Vite storefront and Express/MongoDB API. This repository preserves the existing Aurenza jewellery storefront, bundles, combos, virtual try-on, AI assistant integration, cart, wishlist and admin pages while hardening core API behavior.

## Prerequisites
- Node.js 18+ and npm
- MongoDB local instance or Atlas database
- Optional: Cloudinary, SMTP, Anthropic, EasyPaisa/JazzCash merchant credentials

## Setup
1. Copy `.env.example` to `.env` in `aurenza-backend` and set `MONGODB_URI` plus a long random `JWT_SECRET`.
2. For initial admin creation, set a unique `ADMIN_EMAIL` and `ADMIN_PASSWORD` (minimum 12 characters) in `.env`. Admin creation is opt-in and does not use a public registration route.
3. In `aurenza-backend`, run `npm ci`, then `npm run seed`, then `npm run dev`.
4. In `aurenza-frontend`, run `npm ci`, then `npm run dev`.
5. Frontend dev server proxies `/api` to `http://localhost:5000`. For a deployed API, set `VITE_API_BASE_URL` to the API base path, e.g. `https://api.example.com/api/v1`, and configure backend `CLIENT_URL` / `ADMIN_CLIENT_URL` to exact origins. If frontend and API are on different sites, set `COOKIE_SAME_SITE=none` (requires HTTPS); otherwise keep `lax`.

## Authentication and security notes
- Login sessions use an HttpOnly cookie (`aurenza_session`) with SameSite=Lax and Secure in production. Do not store session credentials in browser localStorage.
- Public registration always creates a customer. Admin creation is through the environment-configured seed bootstrap.
- API authorization remains enforced by backend middleware. Admin UI visibility is not a security boundary.
- Authentication and general API rate limits are process-local. Use a shared rate-limit store before horizontally scaling.
- Do not place `.env` in source control or share it in project archives. `.env.example` contains placeholders only.

## Existing feature notes and external services
- Products, carts, orders and users use MongoDB. Seed creates base categories and optionally an admin, not fake catalogue products.
- EasyPaisa/JazzCash controller endpoints still contain integration scaffolding, not verified production gateway flows. A payment reference submitted by a customer is not accepted as proof of payment; orders stay pending until a verified provider workflow is implemented.
- Email and AI features require valid provider credentials. Errors should be reviewed in backend logs.
- Image uploads require Cloudinary configuration.
- Virtual try-on runs in the browser; transparent product overlay images improve results.

## Commands
Backend: `npm run dev`, `npm start`, `npm run seed`, `npm run check`, `npm test`.
Frontend: `npm run dev`, `npm run build`, `npm run preview`.

## API overview
All application endpoints are under `/api/v1`. Authentication: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PUT /auth/me`, `POST /auth/password-reset/request`, and `POST /auth/password-reset/confirm`. Products: `GET /products` supports search, category, price, stock, sort, page and limit; response uses `{ items, total, page, limit, pages }`. Customer account endpoints are under `/customer` (orders, cancellations, wishlist, eligible reviews, customization requests, support tickets/replies, notifications, password change). Admin operations are under `/admin/ops` (coupons, payment verification, reviews, support, custom requests, content, settings, inventory movements, analytics/CSV reports, staff permissions, audit logs, admin notifications). Public published content is `GET /content`; approved product reviews are `GET /reviews/product/:id`. Order ownership is checked server-side.

## Known limitations before production
- A successful frontend production build and live MongoDB/browser integration tests were not run in the packaging environment; see `../IMPLEMENTATION-REPORT.md` for the exact checks.
- EasyPaisa/JazzCash official APIs and signed/idempotent webhooks still require merchant credentials and implementation. These payment methods are intentionally not accepted by the order-creation API as configured methods.
- MongoDB transactions require a replica set. Stock reservation uses conditional atomic updates and compensating rollback, but full transaction guarantees still need implementation and testing.
- Refund/return/exchange workflows, guest self-service tracking, complete storefront content builder, and full settings-to-checkout wiring remain incomplete.
- The in-memory rate limiter is not suitable for horizontally scaled production. Use a shared rate-limit store.
- Run complete browser, integration, accessibility, security, and deployment tests in staging before launch.
