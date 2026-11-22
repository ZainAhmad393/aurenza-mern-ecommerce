# Aurenza Frontend

React 18 + Vite storefront and admin interface using the existing premium jewellery design and supplied WebP assets.

## Local development
1. Start the backend on `http://localhost:5000` (see `../aurenza-backend/README.md`).
2. Run `npm ci`.
3. Run `npm run dev` and open the Vite URL.
4. Run `npm run build` before deployment.

The frontend uses `withCredentials` for the backend HttpOnly authentication cookie. For production, set `VITE_API_BASE_URL` to the complete API prefix, for example `https://api.example.com/api/v1`, and configure the backend CORS origins and HTTPS.

Existing storefront, bundles, combos, virtual try-on, cart, wishlist, checkout and admin screens are retained. The backend remains the source of truth for price, stock, account access, and orders. Run the application with a configured MongoDB database and test every checkout/admin workflow before production.
