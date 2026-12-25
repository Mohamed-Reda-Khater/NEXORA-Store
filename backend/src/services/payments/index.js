'use strict';

const ApiError = require('../../utils/ApiError');
const codProvider = require('./cod.provider');
const stripeProvider = require('./stripe.provider');

// Payment providers are pluggable: an order is created the same way for every
// method, and only the provider decides what happens next (capture, redirect, ...).
// Stripe sits behind the same interface: stripe.provider.js is enabled only
// when its keys are configured, so the rest of the checkout never changes.
const providers = new Map([
  [codProvider.method, codProvider],
  [stripeProvider.method, stripeProvider],
]);

function getProvider(method) {
  const provider = providers.get(method);
  if (!provider) {
    throw ApiError.badRequest(`Unsupported payment method: ${method}`);
  }
  if (!provider.enabled) {
    throw new ApiError(
      501,
      provider.disabledMessage || 'This payment method is not available yet',
      undefined,
      provider.disabledCode
    );
  }
  return provider;
}

function listAvailableMethods() {
  return [...providers.values()]
    .filter((p) => p.enabled)
    .map((p) => ({ method: p.method, label: p.label }));
}

module.exports = { getProvider, listAvailableMethods };
