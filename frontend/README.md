# Frontend — Angular storefront and admin dashboard

Angular 22 (standalone components, signals, zoneless change detection),
TypeScript, Angular Router with lazy routes, reactive forms, HTTP interceptors,
route guards and Tailwind CSS 4.

```
src/app/
├── core/
│   ├── models/        typed API models
│   ├── services/      auth, cart, wishlist, products, orders, admin, addresses, toasts
│   ├── interceptors/  JWT header + central error handling
│   ├── guards/        auth, admin, guest
│   └── pipes/         money formatting
├── shared/components/ header, footer, product card, pagination, toasts, states
└── features/
    ├── home, shop, product-detail, cart, checkout, wishlist, account
    ├── orders/        history and detail
    ├── auth/          login and register
    ├── admin/         layout, overview, products, product form, categories,
    │                  orders, order detail, customers
    └── not-found
```

Commands: `npm start` (dev server on :4200), `npm run build`,
`npm run serve:dist`, `npm run e2e`.

Point the app at a different API in `src/environments/environment.ts`.
