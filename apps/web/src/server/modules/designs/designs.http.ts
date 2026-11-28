import "server-only";
import { apiError } from "@/server/shared/http";
import { pricingErrorResponse } from "@/server/modules/pricing";
import {
  AssetRejectedError,
  DesignNotFoundError,
  DesignStorageError,
  InvalidDesignError,
} from "./designs.errors";

/** Maps design errors to API responses; pricing/config errors are delegated. */
export function designErrorResponse(error: unknown): Response {
  if (error instanceof DesignNotFoundError) {
    return apiError(404, "DESIGN_NOT_FOUND", "Design not found");
  }
  if (error instanceof InvalidDesignError) {
    return apiError(422, "INVALID_DESIGN", error.message, error.issues);
  }
  if (error instanceof AssetRejectedError) {
    return apiError(error.status, error.code, error.message);
  }
  if (error instanceof DesignStorageError) {
    console.error(error);
    return apiError(503, "STORAGE_UNAVAILABLE", "Saving is temporarily unavailable, try again");
  }
  return pricingErrorResponse(error);
}
