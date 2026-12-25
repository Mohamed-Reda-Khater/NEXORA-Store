# Backend — Express + MongoDB API

See the project README for setup, environment variables and the full route table.

```
src/
├── config/        env loading and the MongoDB connection
├── models/        User, Product, Category, Cart, Order, Review
├── controllers/   request handlers per resource
├── routes/        route tables, mounted under /api
├── middleware/    auth (JWT + roles), validation, upload, error handling
├── validators/    express-validator rule sets
├── services/      pricing, payment providers, mailer, one-time codes
├── utils/         ApiError, asyncHandler, JWT helpers, slugify
├── app.js         express app: security, CORS, static uploads, routes
└── server.js      database connection + HTTP server + graceful shutdown
scripts/
├── load-catalogue.js  opt-in: writes the categories and products, nothing else
├── create-admin.js    the bootstrap path for the first admin account
└── memory-db.js       throwaway local MongoDB for development
```

Commands: `npm run dev`, `npm start`, `npm run catalogue`,
`npm run catalogue -- --fresh`, `npm run admin:create`, `npm run db:memory`,
`npm run test:api`.

The database connection string lives in `.env` (`MONGODB_URI`). Never commit it,
and do not share it if this project is published.
