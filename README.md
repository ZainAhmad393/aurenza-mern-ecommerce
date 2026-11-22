# Aurenza — Full MERN E-commerce Platform

Complete jewellery e-commerce store: React (Vite) frontend + Node/Express/MongoDB backend.

## What's included (fully working)
- Auth (register/login/JWT), customer accounts with addresses
- Product catalog with categories, search, filters
- Cart, Wishlist, Checkout, Order history
- "Build Your Own Bundle" with automatic tiered discounts (5%/10%/15%)
- Event-based Combo deals (Eid, Mehndi, Nikkah, Wedding) — admin creates "Combo A/B/C"
- Virtual Try-On page (default model photos OR user's own upload) using on-device
  AI face/hand landmark detection (MediaPipe) to place earrings/necklace/ring/bracelet
- AI Shopping Assistant ("Aurenza AI") chat widget, backed by Claude (Anthropic API)
- WhatsApp floating contact button
- Full Admin Panel at /admin — dashboard, products CRUD, orders, customers, inventory,
  and a broadcast tool to email special offers to subscribed customers
- Payment integration points for EasyPaisa, JazzCash, and manual Bank Transfer (UBL/HBL)
- Light & Dark mode with a premium "minimal-luxury" design system (Cinzel + Outfit fonts,
  champagne-gold accents, smooth animations via Framer Motion)

## What YOU need to configure before going live
These require your own private credentials — I could not fill these in for you:

1. **MongoDB** — put your Atlas connection string in `aurenza-backend/.env` → `MONGO_URI`
2. **JWT_SECRET** — any long random string
3. **Email (Nodemailer)** — Gmail App Password or SendGrid SMTP creds, for order
   confirmations, welcome emails, and offer broadcasts (`EMAIL_USER`, `EMAIL_PASS`)
4. **AI Assistant** — an Anthropic API key (`ANTHROPIC_API_KEY`) from console.anthropic.com
5. **EasyPaisa / JazzCash** — apply for a merchant account with each provider, then fill
   in the credentials in `.env`. The controller (`src/controllers/paymentController.js`)
   has clearly marked `TODO` sections where you paste in the real API call from their
   merchant documentation once approved. Until then, checkout with these methods will
   show a friendly "not yet configured" message and won't break the app.
6. **Bank Transfer (UBL/HBL)** — just fill your real account title/number/IBAN into `.env`,
   no API needed — this is a manual "pay then confirm" flow.
7. **WhatsApp number** — edit `WHATSAPP_NUMBER` in `aurenza-frontend/src/components/WhatsAppButton.jsx`
8. **Product images & try-on PNGs** — the seed data only creates categories. Add real
   products with real image URLs (or your own uploaded images) via the Admin Panel.
   For Virtual Try-On to work well, upload a transparent PNG per product as `tryOnImage`
   (e.g. a cut-out earring/necklace photo) — this gets overlaid on the customer's photo.

## Local Setup

### Backend
```
cd aurenza-backend
npm install
cp .env.example .env    # then fill in your values
npm run seed             # creates admin user (admin@aurenza.pk / Admin@12345) + categories
npm run dev               # runs on http://localhost:5000
```

### Frontend
```
cd aurenza-frontend
npm install
npm run dev               # runs on http://localhost:5173
```

Visit http://localhost:5173 for the store, and http://localhost:5173/admin/login
(admin@aurenza.pk / Admin@12345 — **change this password immediately**) for the admin panel.

## Notes on Virtual Try-On
This uses Google's MediaPipe (`@mediapipe/tasks-vision`) running entirely in the customer's
browser — no photo is ever uploaded to your server, which is good for privacy and for
avoiding storage costs. Accuracy depends on photo quality (front-facing, good lighting).
For a production-grade version, budget time to fine-tune anchor point offsets per product
category using real test photos of your target customers.

## Suggested next steps
1. Fill in `.env` values above and test each payment method flow end-to-end.
2. Replace placeholder Unsplash images with real Aurenza product photography.
3. Deploy backend (Render/Railway/VPS) and frontend (Vercel/Netlify), pointing the
   frontend's API base URL (`vite.config.js` proxy, or an env var in production) to your
   deployed backend URL.
4. Add SSL/HTTPS in production (required for camera/file APIs used by try-on).
