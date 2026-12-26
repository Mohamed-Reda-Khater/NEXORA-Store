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

<!-- deploy pipeline check -->

## Transactional email

Mail is wired for local development: `MAIL_MODE=console` prints every message
to the server log, so sign-up codes, order confirmations and the newsletter
coupon all work on a fresh clone with no provider.

The hosted instance cannot send mail over SMTP. Render blocks ports 25, 465 and
587, and Gmail only listens on 465/587, so a Gmail SMTP account cannot deliver
from there whatever port is configured. To send from a hosted deployment, use a
provider with an **HTTP API** (not SMTP) and put its credentials in the
environment, then set `MAIL_MODE=api`. The mailer already has the hook for that
path; without credentials the newsletter and sign-up endpoints answer 503 with
`MAIL_SEND_FAILED` instead of pretending the message went out.

The hosted shop now sends through `frontend/api/mail.js`, a Vercel function that
speaks SMTP to Gmail over port 465 (Lambda does not block it). It is called
first, gated by a shared secret header, and the SMTP credentials travel from
the API in the request body. If it fails the mailer falls back to the Gmail
API, then to a Google Apps Script web app, then to Mailjet. All four are gated and reversible.
