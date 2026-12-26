# NEXORA

A small, complete e-commerce store: an Angular storefront, an admin dashboard, and a Node/Express API on MongoDB. Bilingual (English and Arabic, with real right-to-left layout), cash on delivery, no build-time magic — clone it, point it at a database, and it runs.

## Live demo

- **Store:** [nexora-store-eg.vercel.app](https://nexora-store-eg.vercel.app)
- **API:** [nexora-api-83ch.onrender.com](https://nexora-api-83ch.onrender.com) — health check at [api/health](https://nexora-api-83ch.onrender.com/api/health)

Sign in with Google, or create an account with your email and enter the 6-digit code it sends you. The admin dashboard is at [`/admin/overview`](https://nexora-store-eg.vercel.app/admin/overview) and needs an account with the admin role; this repository ships no seeded login (see [Admin notes](#admin-notes)).

Both hosts are on free tiers, so the first request after a quiet spell can take up to a minute while the API wakes up.

One production limitation: the free Render instance blocks outbound SMTP, so the hosted copy cannot send email. On the live site, email sign-up says so and points you to Continue with Google, while Google sign-in, cash on delivery and card payments all work. Run it locally and email works normally.

![Storefront, English](docs/screenshots/shop-en.png)
![Storefront, Arabic](docs/screenshots/shop-ar.png)

## What is in it

**Storefront**
- Home page with hero, flash sale countdown, category grid, best sellers, new arrivals
- Shop page with a filter panel (category counts, availability, price range), active-filter chips, a sort toolbar and a mobile filter sheet
- Product pages with gallery, rating breakdown, reviews and related items
- Cart, checkout with saved addresses, order history and order detail
- Wishlist, account area with profile, password and address book
- Contact page and legal pages (privacy, terms, FAQ)
- Full Arabic translation with RTL layout and a persisted language switch

![Filters, Arabic](docs/screenshots/filters-ar.png)

**Admin dashboard**
- Overview: revenue, orders, customers, average order, 14-day revenue chart, orders by status, best sellers, low stock, latest orders
- Products: list, search, create, edit, image upload, delete
- Categories, orders (status updates with history and notes) and customers

![Admin overview](docs/screenshots/admin-overview.png)
![Admin products](docs/screenshots/admin-products.png)

**Accounts**
- Sign up with a 6-digit code emailed to the address: the account exists but cannot sign in until the code is confirmed
- The code expires in 10 minutes, is stored hashed, allows five tries, and a new one can be asked for after a minute
- Log in with email and password, or with Google; a Google account counts as confirmed and links to an existing address by email
- Forgot password sends a one-time link; resetting signs every other device out
- Every screen exists in both languages, right-to-left in Arabic, with Arabic-Indic digits

**API**
- JWT authentication with roles, validation on every write, consistent error shape
- Catalogue, cart, orders, reviews, wishlist, addresses, uploads
- Faceted counts for the shop filters
- Server-side pricing: subtotals, shipping and free-shipping threshold are calculated by the API, never by the browser

## Stack

| Layer | What |
| --- | --- |
| Frontend | Angular 22 (standalone components, signals), Tailwind CSS 4, no UI kit |
| Backend | Node.js, Express 4, Mongoose 8, JWT, bcrypt, Multer, express-validator, Helmet |
| Database | MongoDB (Atlas or local) |
| Payments | Cash on delivery, or card through Stripe Checkout (hosted page, test mode) |
| Tests | Node test scripts: 89 API checks, 18 browser steps (Puppeteer) |

## Prerequisites

- Node.js 20 or newer (developed on 22)
- npm 10 or newer
- A MongoDB database: a free Atlas cluster, or a local `mongod` (or the bundled in-memory one)

## Quick start

```bash
git clone <your-repo-url> nexora
cd nexora
```

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # then edit .env: MONGODB_URI, JWT_SECRET, SMTP_PASS
```

Mail is on by default: `.env.example` points at Gmail over SMTP, so put a Google app password in `SMTP_PASS` (2-Step Verification on, then Security → App passwords) and the signup code and password reset link arrive as real email. `MAIL_MODE=console` is the offline fallback that only prints them in the terminal.

Set `MONGODB_URI` to your database:

```
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/nexora?retryWrites=true&w=majority
```

Generate a real secret for `JWT_SECRET`:

```bash
openssl rand -hex 48
```

Load the catalogue (categories and products with their images) — this writes **nothing else**:

```bash
npm run catalogue
```

Create your first admin account — there is no seeded login:

```bash
npm run admin:create -- --email you@example.com --password "a long password" --name "Your Name"
```

Start the API:

```bash
npm run dev        # http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
npm install
npm start          # http://localhost:4200
```

Uploaded images (product photos, profile pictures) are stored in MongoDB and served from `/api/files/:id`, so they survive redeploys and restarts; only the images committed in `backend/uploads` are read from disk.

The frontend talks to `http://localhost:4000/api` by default. To point it somewhere else, edit `frontend/src/environments/environment.ts` (`apiUrl` and `fileBaseUrl`).

Sign in at `/login` with the admin account you created, then open `/admin/overview`.

## Environment variables (backend)

Every variable the API reads. Copy `.env.example` to `.env`; `.env` is gitignored and must never be committed.

| Variable | Default | What it does |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` makes missing secrets fail loudly |
| `PORT` | `4000` | HTTP port |
| `MONGODB_URI` | local `store` db | Your MongoDB or Atlas connection string |
| `JWT_SECRET` | dev placeholder | Signs login tokens — set a long random value |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_ORIGIN` | `http://localhost:4200` | Allowed CORS origin |
| `CURRENCY` | `EGP` | Currency code used by the API |
| `SHIPPING_FEE` | `75` | Flat shipping fee |
| `FREE_SHIPPING_THRESHOLD` | `3000` | Order total above which shipping is free |
| `UPLOAD_DIR` | `uploads` | Folder for the product images shipped in the repo; new uploads go to MongoDB |
| `MAX_UPLOAD_MB` | `5` | Upload size limit |
| `MAIL_MODE` | `smtp` | `smtp` sends real mail (the default); `console` only prints messages to the server log, for offline work |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | `smtp.gmail.com` / `587` / auto / Gmail address / app password | SMTP delivery. Use a Google app password, not the account password |
| `MAIL_FROM` | the Gmail address | Sender line |
| `OTP_TTL_MINUTES` | `10` | How long a signup code stays valid |
| `OTP_MAX_ATTEMPTS` | `5` | Wrong tries before the code is locked |
| `OTP_RESEND_COOLDOWN_SECONDS` | `60` | Wait before another code may be sent |
| `RESET_TOKEN_TTL_MINUTES` | `60` | How long a password reset link stays valid |
| `RESET_RESEND_COOLDOWN_SECONDS` | `60` | Wait before another reset link may be sent |
| `OTP_RATE_LIMIT_WINDOW_MINUTES` / `OTP_RATE_LIMIT_MAX` / `FORGOT_RATE_LIMIT_MAX` | `15` / `12` / `8` | Requests allowed per client on the code endpoints |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | empty | Google sign-in; leave empty to switch the feature off cleanly |
| `GOOGLE_REDIRECT_URI` | `http://localhost:4000/api/auth/google/callback` | Must match the URI registered in the Google Cloud console |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | empty | Optional defaults for `npm run admin:create` |

The frontend has no secrets. `frontend/.env.example` documents the optional variables the browser-test scripts read from your shell.

## Scripts

**Backend** (`cd backend`)

| Command | What it does |
| --- | --- |
| `npm run dev` | API with nodemon |
| `npm start` | API, no watcher |
| `npm run catalogue` | Load categories and products (add `-- --fresh` to wipe and reload) |
| `npm run admin:create` | Create or repair an admin account |
| `npm run db:memory` | Throwaway in-memory MongoDB for local work |
| `npm run test:api` | 79 API checks against a temporary database |

**Frontend** (`cd frontend`)

| Command | What it does |
| --- | --- |
| `npm start` | Dev server on :4200 |
| `npm run build` | Production build into `dist/` |
| `npm run serve:dist` | Serve the built app on :4200 |
| `npm run e2e` | 17 browser steps (needs the API, the catalogue and the test accounts) |

## Project structure

```
backend/
  src/            Express app: config, models, controllers, routes, middleware, services
  scripts/        load-catalogue.js, create-admin.js, memory-db.js
  tests/          API test suite and its fixtures
  uploads/        product images served at /uploads
frontend/
  src/app/        features (home, shop, product, cart, checkout, orders, account, admin…)
  src/app/core/   services, models, i18n (English and Arabic catalogues)
  e2e/            browser test scripts
docs/             design spec and screenshots
video/            scripts that render the demo video (optional)
```

## Admin notes

- Roles are `customer` and `admin`; the admin area is guarded by role, not just by login.
- Order statuses: `pending → confirmed → processing → shipped → delivered`, plus `cancelled`. Every change is recorded in the order's status history with a timestamp and an optional note.
- Two payment methods at checkout: cash on delivery, and card through Stripe Checkout in test mode. Card appears as soon as `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY` are in `.env`, and only cash on delivery shows without them (`STRIPE_ENABLED=false` hides card while the keys stay)
- Cash on delivery is unchanged: marking an order `delivered` records the payment
- Card orders open Stripe's own hosted page, start as pending payment, and are confirmed by the Stripe webhook (or by the success page asking Stripe directly); a cancelled session leaves the order unpaid and puts the stock back
- Card is hidden automatically when the Stripe keys are absent, and the API then answers with a translatable `STRIPE_NOT_CONFIGURED` error instead of failing
- Product images are uploaded to `backend/uploads` and served from `/uploads`; the catalogue ships with its photography.
- Language is a per-visitor choice, stored in the browser. English is the default; Arabic switches the whole app to RTL.

## Deploying

A step-by-step guide for putting this online (MongoDB Atlas + Render for the API + Vercel for the storefront, including the free-tier traps) is in **[DEPLOY.md](DEPLOY.md)**.

The production build reads its API URL from an environment variable:

```bash
cd frontend
API_URL=https://your-api.onrender.com/api npm run build
```

`frontend/scripts/set-env.mjs` writes `src/environments/environment.production.ts` from `API_URL` before the build, so nothing needs editing by hand. The API reads its configuration from the same variables in production as in development, and refuses to start if `MONGODB_URI` or `JWT_SECRET` are missing when `NODE_ENV=production`.

A production-like local stack is included: `docker compose up --build`.

## Data is not included

This repository contains code, the catalogue loader and product images — **not a database**. Your database starts empty except for the catalogue you load with `npm run catalogue`. There are no demo users, no demo orders and no demo reviews: create your own admin with `npm run admin:create` and the shop is yours.

## Publishing this repository

- `.env` is gitignored and is not part of any archive: keep it that way. If a connection string or SMTP password ever lands in a tracked file, rotate it.
- `JWT_SECRET` must be a real random value in any deployment.
- The demo passwords in `backend/tests/fixtures.js` and `frontend/e2e/` exist only for the test suites and never touch a real database.

## Credits

Photography: Pexels (Pexels License) — see `CREDITS.md`. Typefaces: Poppins and IBM Plex Sans Arabic (SIL Open Font License).

## License

MIT — see `LICENSE`.

## Card payments (Stripe, test mode)

Card payment is optional. With no keys the store runs exactly as before: the card
option is not shown and `POST /api/orders` with `paymentMethod: "card"` answers
`501` with the code `STRIPE_NOT_CONFIGURED`.

Add to `backend/.env`:

```
STRIPE_SECRET_KEY=sk_test_...        # secret, server only
STRIPE_PUBLISHABLE_KEY=pk_test_...   # public; also in frontend/src/environments/environment.ts
STRIPE_WEBHOOK_SECRET=whsec_...      # optional locally, see below
STRIPE_CURRENCY=egp
```

How an order flows:

1. `POST /api/orders` with `paymentMethod: "card"` creates the order (`paymentStatus: pending`, stock reserved) and a Stripe Checkout Session, and returns `payment.redirectUrl`.
2. The browser goes to Stripe's hosted page. Nothing about the card touches this app.
3. Stripe returns the customer to `/checkout/success?session_id=...`. That page calls `GET /api/payments/stripe/success`, which asks Stripe for the session and, when `payment_status` is `paid`, marks the order paid and confirmed. The webhook produces the same result, so the two cannot conflict: marking an order paid twice is a no-op.
4. `/checkout/cancel?session_id=...` releases the order: it stays unpaid, it is cancelled, the stock goes back, and the cart is untouched.

The webhook endpoint is `POST /api/payments/webhook`. It verifies the Stripe
signature with `STRIPE_WEBHOOK_SECRET` and answers `503` with
`STRIPE_WEBHOOK_NOT_CONFIGURED` when that secret is missing, so the rest of the
card flow keeps working without it.

Local development with the Stripe CLI:

```bash
stripe login
stripe listen --forward-to localhost:4000/api/payments/webhook
# prints: Ready! Your webhook signing secret is whsec_...  -> put it in STRIPE_WEBHOOK_SECRET
stripe trigger checkout.session.completed
```

Production: Dashboard → Developers → Webhooks → Add endpoint, URL
`https://your-api-host/api/payments/webhook`, events
`checkout.session.completed`, `checkout.session.expired`,
`checkout.session.async_payment_failed`; copy the signing secret into
`STRIPE_WEBHOOK_SECRET`.

Test cards: `4242 4242 4242 4242`, any future expiry, any CVC.
