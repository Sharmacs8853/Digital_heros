import type { DesignIssue } from "@dh/core";

/** No design with this id that the caller may see (→ 404; also hides others' designs). */
export class DesignNotFoundError extends Error {
  override name = "DesignNotFoundError";
}

/** The design can't be saved as sent, e.g. wrong canvas or someone else's file (→ 422). */
export class InvalidDesignError extends Error {
  override name = "InvalidDesignError";
  constructor(
    message: string,
    readonly issues: readonly DesignIssue[] = [],
  ) {
    super(message);
  }
}

/** Uploaded file refused: wrong type, too big, too small (→ 413 / 415 / 422). */
export class AssetRejectedError extends Error {
  override name = "AssetRejectedError";
  constructor(
    readonly status: 413 | 415 | 422,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Storage or database failure (→ 503). */
export class DesignStorageError extends Error {
  override name = "DesignStorageError";
}
