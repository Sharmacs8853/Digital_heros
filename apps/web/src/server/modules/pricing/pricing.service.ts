import "server-only";
import { createHash } from "node:crypto";
import { calculatePrice, type Database, type PriceBreakdown, type QuoteRequest } from "@dh/core";
import type { Db } from "@/server/shared/db";
import { findProductBySlug, PricingUnavailableError } from "./pricing.repository";

type QuoteInsert = Database["public"]["Tables"]["price_quotes"]["Insert"];

/** No active product with this slug (â†’ 404). */
export class ProductNotFoundError extends Error {
  override name = "ProductNotFoundError";
}

/**
 * Stateless price calculation. `catalogDb` must respect RLS (public or user
 * client) so hidden products and retired options can never be priced.
 * Throws ProductNotFoundError, InvalidConfigurationError, PricingDataError.
 */
export async function quotePrice(catalogDb: Db, request: QuoteRequest): Promise<PriceBreakdown> {
  const product = await findProductBySlug(catalogDb, request.productSlug);
  if (!product) throw new ProductNotFoundError(`No active product "${request.productSlug}"`);
  return calculatePrice(product, request);
}

export type SavedQuote = {
  quoteId: string;
  expiresAt: string;
  breakdown: PriceBreakdown;
};

/**
 * Re-calculates on the server (never trusts a client price) and stores the result.
 * `adminDb` is the service-role client: price_quotes is server-write-only.
 * `userId` must come from a verified session, never from the request body.
 */
export async function saveQuote(
  catalogDb: Db,
  adminDb: Db,
  userId: string,
  request: QuoteRequest,
): Promise<SavedQuote> {
  const product = await findProductBySlug(catalogDb, request.productSlug);
  if (!product) throw new ProductNotFoundError(`No active product "${request.productSlug}"`);
  const breakdown = calculatePrice(product, request);

  // Store the RESOLVED configuration (defaults filled in), so the quote is self-describing.
  const config = {
    productSlug: request.productSlug,
    widthMm: product.pricingModel === "area" ? (request.widthMm ?? null) : null,
    heightMm: product.pricingModel === "area" ? (request.heightMm ?? null) : null,
    quantity: request.quantity,
    options: Object.fromEntries(breakdown.selections.map((s) => [s.group, s.value])),
  };

  const { data, error } = await adminDb
    .from("price_quotes")
    .insert({
      user_id: userId,
      product_id: product.id,
      pricing_version: breakdown.pricingVersion,
      config,
      config_hash: hashConfig(product.id, config),
      // PriceBreakdown is plain JSON data; only its `readonly` modifiers upset the Json type.
      breakdown: breakdown as unknown as QuoteInsert["breakdown"],
      total_gross_minor: breakdown.total,
      currency: breakdown.currency,
    })
    .select("id, expires_at")
    .single();

  if (error) {
    throw new PricingUnavailableError(`Failed to save quote: ${error.message}`, { cause: error });
  }
  return { quoteId: data.id, expiresAt: data.expires_at, breakdown };
}

/** Stable hash of product + configuration (key order independent), for de-duplication. */
function hashConfig(productId: string, config: Record<string, unknown>): string {
  return createHash("sha256")
    .update(JSON.stringify({ productId, config: sortKeys(config) }))
    .digest("hex");
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, sortKeys(v)]),
    );
  }
  return value;
}
