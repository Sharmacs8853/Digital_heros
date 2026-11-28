import "server-only";
import { InvalidConfigurationError, PricingDataError } from "@dh/core";
import { apiError } from "@/server/shared/http";
import { PricingUnavailableError } from "./pricing.repository";
import { ProductNotFoundError } from "./pricing.service";

/** Maps pricing errors to API responses. Unknown errors never leak details to the client. */
export function pricingErrorResponse(error: unknown): Response {
  if (error instanceof InvalidConfigurationError) {
    return apiError(
      422,
      "INVALID_CONFIGURATION",
      "This configuration can't be priced",
      error.issues,
    );
  }
  if (error instanceof ProductNotFoundError) {
    return apiError(404, "PRODUCT_NOT_FOUND", "Product not found");
  }
  if (error instanceof PricingUnavailableError) {
    console.error(error);
    return apiError(503, "PRICING_UNAVAILABLE", "Pricing is temporarily unavailable, try again");
  }
  if (error instanceof PricingDataError) {
    console.error(error); // our data is wrong: alert-worthy, but not the customer's fault
    return apiError(500, "PRICING_DATA_ERROR", "This product can't be priced right now");
  }
  // Log the full stack: the message alone ("cannot read x of undefined") rarely says where.
  console.error("Unhandled API error", error instanceof Error ? (error.stack ?? error) : error);
  return apiError(500, "INTERNAL_ERROR", "Something went wrong");
}
