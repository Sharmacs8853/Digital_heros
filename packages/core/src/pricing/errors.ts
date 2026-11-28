/** One problem with a customer's configuration, tied to the field that caused it. */
export type ConfigIssue = Readonly<{
  /** "quantity", "widthMm", "heightMm" or "options.<groupCode>" */
  field: string;
  message: string;
}>;

/**
 * The customer's configuration is not allowed for this product (→ HTTP 422).
 * Carries every issue at once so a form can show all errors together.
 */
export class InvalidConfigurationError extends Error {
  override name = "InvalidConfigurationError";

  constructor(readonly issues: readonly ConfigIssue[]) {
    super(`Invalid configuration: ${issues.map((i) => `${i.field}: ${i.message}`).join("; ")}`);
  }
}

/**
 * The product's own pricing data is broken, e.g. a malformed rate (→ HTTP 500).
 * This is our bug or a bad admin edit, never the customer's fault.
 */
export class PricingDataError extends Error {
  override name = "PricingDataError";
}
