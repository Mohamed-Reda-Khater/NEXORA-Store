/**
 * The API's stable error codes, each mapped to the English sentence that is
 * also its translation key. One place, so the sign-in screen and the global
 * error interceptor always say the same thing.
 */
export const ERROR_CODE_MESSAGES: Record<string, string> = {
  EMAIL_IN_USE: 'An account with this email already exists',
  EMAIL_NOT_VERIFIED: 'Confirm your email address before signing in. We can send you a new code.',
  EMAIL_ALREADY_VERIFIED: 'This email is already confirmed. Please log in.',
  INVALID_CREDENTIALS: 'Email or password is incorrect',
  OTP_INVALID: 'That code is incorrect or has expired.',
  OTP_EXPIRED: 'That code has expired. Send a new one.',
  OTP_TOO_MANY_ATTEMPTS: 'Too many incorrect codes. Send a new one.',
  RESET_TOKEN_INVALID: 'This reset link is no longer valid. Please ask for a new one.',
  GOOGLE_NOT_CONFIGURED: 'Google sign-in is not configured.',
  GOOGLE_FAILED: 'Google sign-in did not finish. Please try again.',
  GOOGLE_CANCELLED: 'Google sign-in was cancelled.',
  GOOGLE_NO_EMAIL: 'Google did not share an email address for that account.',
  GOOGLE_EMAIL_UNVERIFIED: 'That Google email is not verified, so it cannot be used.',
  TOO_MANY_REQUESTS: 'Too many attempts. Please wait a moment and try again.',
  MAIL_SEND_FAILED: 'Email sign-up is temporarily unavailable. Use "Continue with Google" to create your account.',
  CURRENT_PASSWORD_INCORRECT: 'Your current password is incorrect',
  CURRENT_PASSWORD_REQUIRED: 'Enter your current password',
  STRIPE_NOT_CONFIGURED: 'Card payments are not available right now.',
  STRIPE_WEBHOOK_NOT_CONFIGURED: 'Card payments are not available right now.',
  STRIPE_WEBHOOK_INVALID: 'The payment notification could not be verified.',
  STRIPE_SESSION_MISSING: 'The payment session is missing. Open your orders to check the status.',
  STRIPE_CHECKOUT_FAILED: 'Stripe did not open a payment page. Please try again.',
  ORDER_ALREADY_PAID: 'This order is already paid. Please contact us so we can cancel and refund it.',
  ORDER_NOT_PAID:
    'This card order has not been paid yet. Wait for the payment to clear, or cancel the order instead.',
  RETURN_NOT_CHARGED:
    'This order was never charged, so there is nothing to refund. Close the return as received instead.',
  RETURN_ALREADY_REFUNDED: 'This return has already been refunded',
  STRIPE_NOTHING_TO_REFUND: 'This order has no card payment to refund.',
  STRIPE_REFUND_FAILED: 'Stripe did not confirm the refund. Nothing was changed.',
};
