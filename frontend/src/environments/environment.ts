export const environment = {
  production: false,
  apiUrl: 'http://localhost:4000/api',
  fileBaseUrl: 'http://localhost:4000',
  // Stripe test publishable key. Public by design; the secret key stays on the server.
  // The hosted Checkout redirect does not need it, but it is here for Stripe.js later.
  stripePublishableKey: 'pk_test_51UMLrZ5sAEWDaE0O73lpRihX9gbHISni5g3dsHmNPiLojmd2BwGpnfyZ3rv5TSMl4FQJw7aGx3ql4oV0TIOioio300TJJJeE3d',
};
