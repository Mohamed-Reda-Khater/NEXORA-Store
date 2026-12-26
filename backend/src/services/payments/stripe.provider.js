'use strict';

/**
 * Card payments through Stripe Checkout.
 *
 * The customer never types a card number into this store: the order is created
 * here, then the browser is sent to the Stripe-hosted Checkout page. Stripe
 * calls our webhook when the payment completes, and only then does the order
 * become paid and confirmed.
 *
 * Configuration (all optional — without the keys the method is simply hidden
 * and the API answers with a translatable error):
 *   STRIPE_SECRET_KEY      sk_test_... (server only, never in the frontend)
 *   STRIPE_PUBLISHABLE_KEY pk_test_... (sent to the frontend env; not needed to
 *                          redirect to the hosted page, kept for completeness)
 *   STRIPE_WEBHOOK_SECRET  whsec_...  (verifies that a webhook came from Stripe)
 *   STRIPE_CURRENCY        egp (default)
 */
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { stripeCustomerFor } = require('./stripe-customer');

let sdkClient = null;
let injectedClient = null;

function configured() {
  // Cash on delivery is the store's default method, and card rides on the keys
  // themselves: as soon as both Stripe keys are in the environment the card
  // option appears, with no extra flag to remember. STRIPE_ENABLED=false is the
  // only switch that turns it off again.
  if (String(process.env.STRIPE_ENABLED || '').toLowerCase() === 'false') return false;
  return Boolean(
    env.stripeSecretKey &&
      env.stripeSecretKey.trim() &&
      env.stripePublishableKey &&
      env.stripePublishableKey.trim()
  );
}

function webhookConfigured() {
  return Boolean(env.stripeWebhookSecret && env.stripeWebhookSecret.trim());
}

/** The Stripe SDK client, built on first use so a missing key never breaks boot. */
function client() {
  if (injectedClient) return injectedClient;
  if (!configured()) return null;
  if (!sdkClient) {
    // Required lazily: `require('stripe')` at the top of the file would run
    // before the tests can decide whether the feature is on.
    const Stripe = require('stripe');
    sdkClient = new Stripe(env.stripeSecretKey);
  }
  return sdkClient;
}

/** Test seam: swap the real SDK for a stub, or pass null to go back to the real one. */
function setClient(fake) {
  injectedClient = fake || null;
  sdkClient = null;
}

function currency() {
  return (env.stripeCurrency || 'egp').toLowerCase();
}

function clientOrigin() {
  return (env.clientOrigin || 'http://localhost:4200').split(',')[0].trim();
}

function successUrl() {
  return `${clientOrigin()}/checkout/success?session_id={CHECKOUT_SESSION_ID}`;
}

function cancelUrl() {
  return `${clientOrigin()}/checkout/cancel?session_id={CHECKOUT_SESSION_ID}`;
}

/**
 * One line per product, plus shipping when it is charged. Stripe adds them up,
 * so the sum has to equal the order total to the cent; when rounding ever makes
 * that untrue, a single line for the whole order is used instead.
 */
function lineItems(order) {
  const code = currency();
  const items = order.items.map((item) => ({
    quantity: item.quantity,
    price_data: {
      currency: code,
      unit_amount: Math.round((item.lineTotal / item.quantity) * 100),
      product_data: { name: item.name },
    },
  }));
  if (order.shippingFee > 0) {
    items.push({
      quantity: 1,
      price_data: {
        currency: code,
        unit_amount: Math.round(order.shippingFee * 100),
        product_data: { name: 'Shipping' },
      },
    });
  }

  const sum = items.reduce((total, item) => total + item.price_data.unit_amount * item.quantity, 0);
  if (sum === Math.round(order.total * 100)) return items;

  return [
    {
      quantity: 1,
      price_data: {
        currency: code,
        unit_amount: Math.round(order.total * 100),
        product_data: { name: `Order ${order.orderNumber}` },
      },
    },
  ];
}

module.exports = {
  method: 'card',
  label: 'Card',
  get enabled() {
    return configured();
  },
  get disabledMessage() {
    return 'Card payments are not enabled on this store yet';
  },
  disabledCode: 'STRIPE_NOT_CONFIGURED',

  configured,
  webhookConfigured,
  setClient,
  client,

  /**
   * Creates the Checkout Session for a freshly created order.
   * @returns {Promise<{paymentStatus: string, status: string, sessionId: string, url: string, reference: string, instructions: string}>}
   */
  async initiate(order, context = {}) {
    const stripe = client();
    if (!stripe) {
      throw ApiError.unavailable(
        'Card payments are not configured on this store',
        undefined,
        'STRIPE_NOT_CONFIGURED'
      );
    }

    const metadata = { orderId: String(order._id), orderNumber: order.orderNumber };
    const billing = await stripeCustomerFor(stripe, order, context);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      // Card only, and Link switched off for the session: the customer types
      // the card number on the Stripe page instead of being offered the Link
      // one-click wallet (which hides the card fields behind "Pay with Link").
      // allowed_payment_method_types filters the eligible methods; the older
      // payment_method_types parameter is no longer accepted on this API version.
      allowed_payment_method_types: ['card'],
      wallet_options: { link: { display: 'never' } },
      line_items: lineItems(order),
      success_url: successUrl(),
      cancel_url: cancelUrl(),
      client_reference_id: String(order._id),
      ...(billing.customer ? billing : { customer_email: context.customerEmail || undefined }),
      metadata,
      payment_intent_data: { metadata },
    });

    if (!session || !session.url) {
      throw ApiError.unavailable(
        'Stripe did not return a checkout page',
        undefined,
        'STRIPE_CHECKOUT_FAILED'
      );
    }

    return {
      paymentStatus: 'pending',
      status: 'pending',
      sessionId: session.id,
      url: session.url,
      reference: session.id,
      instructions: 'Pay securely on the Stripe page. The order is confirmed once the payment completes.',
    };
  },

  /**
   * Returns the money for a paid card order. Uses the PaymentIntent recorded when
   * the session was paid; throws when there is nothing to refund so the caller
   * never claims a refund that did not happen.
   * @returns {Promise<{refundId: string, amount: number, status: string}>}
   */
  async refund(order) {
    const stripe = client();
    if (!stripe) {
      throw ApiError.unavailable(
        'Card payments are not configured on this store',
        undefined,
        'STRIPE_NOT_CONFIGURED'
      );
    }
    if (!order.paymentIntentId) {
      throw ApiError.badRequest(
        'This order has no Stripe payment to refund',
        undefined,
        'STRIPE_NOTHING_TO_REFUND'
      );
    }

    const refund = await stripe.refunds.create({ payment_intent: order.paymentIntentId });
    if (!refund || !refund.id) {
      throw ApiError.unavailable(
        'Stripe did not confirm the refund',
        undefined,
        'STRIPE_REFUND_FAILED'
      );
    }
    return { refundId: refund.id, amount: refund.amount, status: refund.status };
  },

  /** Verifies the Stripe signature and returns the event. Throws on anything else. */
  verifyWebhook(payload, signature) {
    const stripe = client();
    if (!stripe || !configured()) {
      throw ApiError.unavailable(
        'Card payments are not configured on this store',
        undefined,
        'STRIPE_NOT_CONFIGURED'
      );
    }
    if (!webhookConfigured()) {
      throw ApiError.unavailable(
        'The Stripe webhook secret is not configured on this store',
        undefined,
        'STRIPE_WEBHOOK_NOT_CONFIGURED'
      );
    }
    if (!signature) {
      throw ApiError.badRequest(
        'Missing Stripe signature',
        undefined,
        'STRIPE_WEBHOOK_INVALID'
      );
    }

    try {
      return stripe.webhooks.constructEvent(payload, signature, env.stripeWebhookSecret);
    } catch (error) {
      throw ApiError.badRequest(
        'Stripe webhook signature verification failed',
        undefined,
        'STRIPE_WEBHOOK_INVALID'
      );
    }
  },

  async retrieveSession(sessionId) {
    const stripe = client();
    if (!stripe) {
      throw ApiError.unavailable(
        'Card payments are not configured on this store',
        undefined,
        'STRIPE_NOT_CONFIGURED'
      );
    }
    return stripe.checkout.sessions.retrieve(sessionId);
  },
};
