import type { DesignIssue } from "@dh/core";

/** Proof / order line not found or not the caller's (→ 404). */
export class ProofNotFoundError extends Error {
  override name = "ProofNotFoundError";
}

/** The action doesn't fit the current state, e.g. already approved (→ 409). */
export class ProofConflictError extends Error {
  override name = "ProofConflictError";
}

/** Updated artwork can't be used, e.g. different size or preflight errors (→ 422). */
export class ArtworkRejectedError extends Error {
  override name = "ArtworkRejectedError";
  constructor(
    message: string,
    readonly issues: readonly DesignIssue[] = [],
  ) {
    super(message);
  }
}

/** The CSV can't be used (→ 422, with row-numbered problems). */
export class VariableDataRejectedError extends Error {
  override name = "VariableDataRejectedError";
  constructor(
    message: string,
    readonly problems: readonly { row: number | null; message: string }[] = [],
  ) {
    super(message);
  }
}

/** Storage / database failure (→ 503). */
export class ProofsUnavailableError extends Error {
  override name = "ProofsUnavailableError";
}
