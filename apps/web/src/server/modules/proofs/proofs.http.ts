import "server-only";
import { apiError } from "@/server/shared/http";
import {
  ArtworkRejectedError,
  ProofConflictError,
  ProofNotFoundError,
  ProofsUnavailableError,
  VariableDataRejectedError,
} from "./proofs.errors";

export function proofsErrorResponse(error: unknown): Response {
  if (error instanceof ProofNotFoundError) return apiError(404, "NOT_FOUND", error.message);
  if (error instanceof ProofConflictError) return apiError(409, "CONFLICT", error.message);
  if (error instanceof ArtworkRejectedError) {
    return apiError(422, "ARTWORK_REJECTED", error.message, error.issues);
  }
  if (error instanceof VariableDataRejectedError) {
    return apiError(422, "CSV_REJECTED", error.message, error.problems);
  }
  if (error instanceof ProofsUnavailableError) {
    console.error(error);
    return apiError(503, "PROOFS_UNAVAILABLE", "Proofs are temporarily unavailable, try again");
  }
  console.error("Unhandled proofs error", error instanceof Error ? error.stack : error);
  return apiError(500, "INTERNAL_ERROR", "Something went wrong");
}
