/** The cart has lines that can't be ordered (→ 422). */
export class CartNotReadyError extends Error {
  override name = "CartNotReadyError";
}

/** STRIPE_SECRET_KEY isn't configured (→ 503). */
export class PaymentsNotConfiguredError extends Error {
  override name = "PaymentsNotConfiguredError";
}

/** Stripe or the database failed while starting/confirming a payment (→ 502/503). */
export class PaymentProviderError extends Error {
  override name = "PaymentProviderError";
}

/** Database failure for orders (→ 503). */
export class OrdersUnavailableError extends Error {
  override name = "OrdersUnavailableError";
}
