import "server-only";
import { apiError } from "@/server/shared/http";
import { cartErrorResponse } from "@/server/modules/cart";
import {
  CartNotReadyError,
  OrdersUnavailableError,
  PaymentProviderError,
  PaymentsNotConfiguredError,
} from "./orders.errors";

/** Maps checkout/order errors to API responses; cart and pricing errors are delegated. */
export function ordersErrorResponse(error: unknown): Response {
  if (error instanceof CartNotReadyError) {
    return apiError(422, "CART_NOT_READY", error.message);
  }
  if (error instanceof PaymentsNotConfiguredError) {
    return apiError(
      503,
      "PAYMENTS_NOT_CONFIGURED",
      "Payments aren't set up yet. Please try later.",
    );
  }
  if (error instanceof PaymentProviderError) {
    console.error(error, error.cause);
    return apiError(
      502,
      "PAYMENT_PROVIDER_ERROR",
      "Couldn't reach the payment provider. Try again.",
    );
  }
  if (error instanceof OrdersUnavailableError) {
    console.error(error);
    return apiError(503, "ORDERS_UNAVAILABLE", "Orders are temporarily unavailable, try again");
  }
  return cartErrorResponse(error);
}
