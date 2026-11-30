import "server-only";
import { apiError } from "@/server/shared/http";
import { designErrorResponse } from "@/server/modules/designs";
import { CartUnavailableError } from "./cart.repository";
import { CartFullError, CartItemNotFoundError } from "./cart.service";

/** Maps cart errors to API responses; design and pricing errors are delegated. */
export function cartErrorResponse(error: unknown): Response {
  if (error instanceof CartItemNotFoundError) {
    return apiError(404, "CART_ITEM_NOT_FOUND", "That item is no longer in your cart");
  }
  if (error instanceof CartFullError) {
    return apiError(422, "CART_FULL", error.message);
  }
  if (error instanceof CartUnavailableError) {
    console.error(error);
    return apiError(503, "CART_UNAVAILABLE", "The cart is temporarily unavailable, try again");
  }
  return designErrorResponse(error);
}
