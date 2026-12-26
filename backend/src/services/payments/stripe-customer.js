'use strict';

/**
 * Stripe Checkout opens with the billing country set to the Stripe account's
 * own country (the US for this store) unless it is told who the customer is.
 * Building a Stripe customer from the order's delivery address lets the page
 * start on Egypt, so a local customer never has to hunt for the country list.
 *
 * Any failure returns an empty object: the caller then falls back to the plain
 * email-only session, so card checkout can never break because of this.
 */
function countryCode(value) {
  const name = String(value || '').trim();
  if (/^[A-Za-z]{2}$/.test(name)) return name.toUpperCase();
  return 'EG';
}

async function stripeCustomerFor(stripe, order, context = {}) {
  const address = (order && order.shippingAddress) || {};
  try {
    const customer = await stripe.customers.create({
      email: context.customerEmail || undefined,
      name: address.fullName || undefined,
      address: {
        line1: address.street || undefined,
        city: address.city || undefined,
        state: address.state || undefined,
        postal_code: address.postalCode || undefined,
        country: countryCode(address.country),
      },
    });
    if (!customer || !customer.id) return {};
    console.info('[stripe] checkout customer', customer.id, countryCode(address.country));
    return {
      customer: customer.id,
      customer_update: { address: 'auto', name: 'auto' },
    };
  } catch (error) {
    console.warn('[stripe] customer prefill skipped:', (error && error.message) || error);
    return {};
  }
}

module.exports = { stripeCustomerFor, countryCode };
