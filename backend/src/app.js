'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error');
const { uploadRoot } = require('./middleware/upload');

const app = express();

// Render (and most hosts) put a proxy in front: trust it for protocol and client IP.
app.set('trust proxy', 1);

app.use(
  helmet({
    // Product images are served from this origin and displayed on the Angular origin.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = env.clientOrigin.split(',').map((origin) => origin.trim());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      // Refuse the origin without throwing, so a stray origin cannot take the API down.
      return callback(null, false);
    },
    credentials: true,
  })
);

// Stripe signs the raw request body, so its webhook is mounted before the JSON
// parser turns the body into an object.
app.use('/api/payments/webhook', require('./routes/stripeWebhook.routes'));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
if (env.isProduction) app.use(morgan('combined'));
else if (env.nodeEnv !== 'test') app.use(morgan('dev'));

// Uploaded product images are served as static files.
app.use('/uploads', express.static(uploadRoot, { maxAge: '7d' }));

app.use('/api/files', require('./routes/files.routes'));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
