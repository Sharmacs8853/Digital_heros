import { z } from "zod";
import type { CurrencyCode } from "../money/money";
import { PricingDataError } from "./errors";
import type { PriceBreakdown } from "./types";

/** Totals of several priced lines (cart summary, order header). Minor units. */
export type CartTotals = Readonly<{
  currency: CurrencyCode;
  subtotalNet: number;
  discount: number;
  setupFees: number;
  net: number;
  tax: number;
  total: number;
}>;

/**
 * Adds up line breakdowns exactly as each line was priced (tax is per line, so
 * the total is the sum of line totals — nothing is re-rounded here).
 * Returns null for an empty cart. Mixed currencies are a data error.
 */
export function sumBreakdowns(lines: readonly PriceBreakdown[]): CartTotals | null {
  const [first] = lines;
  if (!first) return null;

  const totals = { subtotalNet: 0, discount: 0, setupFees: 0, net: 0, tax: 0, total: 0 };
  for (const line of lines) {
    if (line.currency !== first.currency) {
      throw new PricingDataError(
        `Mixed currencies in one cart: ${first.currency} and ${line.currency}`,
      );
    }
    totals.subtotalNet += line.subtotalNet;
    totals.discount += line.discount?.amount ?? 0;
    totals.setupFees += line.setupFee;
    totals.net += line.net;
    totals.tax += line.tax.amount;
    totals.total += line.total;
  }
  for (const [key, value] of Object.entries(totals)) {
    if (!Number.isSafeInteger(value)) throw new PricingDataError(`Cart ${key} is too large`);
  }
  return { currency: first.currency, ...totals };
}

export const MAX_CART_LINES = 50;

const quantity = z
  .number({ error: "quantity must be a number" })
  .int({ error: "Quantity must be a whole number" })
  .min(1, { error: "Quantity must be at least 1" })
  .max(1_000_000);

/** Body of POST /api/v1/cart/items. */
export const addToCartSchema = z.object({
  designId: z.uuid({ error: "designId is not valid" }),
  quantity,
});

/** Body of PATCH /api/v1/cart/items/:id. */
export const updateCartItemSchema = z.object({ quantity });

export type AddToCartRequest = z.infer<typeof addToCartSchema>;
export type UpdateCartItemRequest = z.infer<typeof updateCartItemSchema>;
