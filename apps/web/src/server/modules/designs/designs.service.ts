import "server-only";
import {
  assetPaths,
  calculatePrice,
  InvalidConfigurationError,
  resolvePrintArea,
  validateDesign,
  type ConfigurableProduct,
  type DesignConfig,
  type DesignIssue,
  type PrintArea,
  type SaveDesignRequest,
} from "@dh/core";
import type { Db } from "@/server/shared/db";
import { findProductBySlug, ProductNotFoundError } from "@/server/modules/pricing";
import { DesignNotFoundError, InvalidDesignError } from "./designs.errors";
import { insertDesign, updateDesign } from "./designs.repository";

export type DesignContext = {
  product: ConfigurableProduct;
  /** Configuration with defaults filled in, as stored with the design. */
  config: DesignConfig;
  printArea: PrintArea;
};

/**
 * Turns a (possibly hand-crafted) configuration into a trusted design context:
 * the pricing engine validates size and options and fills defaults, then the print
 * area is DERIVED from the product — the client's canvas is never trusted.
 */
export async function resolveDesignContext(
  catalogDb: Db,
  productSlug: string,
  requested: { widthMm: number | null; heightMm: number | null; options: Record<string, string> },
): Promise<DesignContext> {
  const product = await findProductBySlug(catalogDb, productSlug);
  if (!product) throw new ProductNotFoundError(`No active product "${productSlug}"`);

  const breakdown = calculatePrice(product, {
    widthMm: requested.widthMm,
    heightMm: requested.heightMm,
    quantity: product.qtyRules.min,
    options: requested.options,
  }); // throws InvalidConfigurationError

  const isArea = product.pricingModel === "area";
  const config: DesignConfig = {
    widthMm: isArea ? requested.widthMm : null,
    heightMm: isArea ? requested.heightMm : null,
    options: Object.fromEntries(breakdown.selections.map((s) => [s.group, s.value])),
  };

  const printArea = resolvePrintArea(product, config);
  if (!printArea) {
    throw new InvalidConfigurationError([
      { field: "productSlug", message: `${product.name} can't be designed online yet` },
    ]);
  }
  return { product, config, printArea };
}

export type SaveDesignResult = { id: string; issues: DesignIssue[] };

/**
 * Create (no id) or update a design for the signed-in user.
 * Drafts may still have preflight errors (work in progress) — those are returned,
 * and block proofing later. What is NEVER saved: a canvas that doesn't match the
 * product, or an image that isn't in the caller's own storage folder.
 */
export async function saveDesign(
  userDb: Db,
  catalogDb: Db,
  userId: string,
  request: SaveDesignRequest,
  designId?: string,
): Promise<SaveDesignResult> {
  const ctx = await resolveDesignContext(catalogDb, request.productSlug, request.config);

  // Exactly "<own user id>/<uuid>.<ext>" as uploadDesignAsset creates it — no "../" tricks.
  const ownAsset = new RegExp(`^${userId}/[0-9a-f-]{36}\\.(png|jpg|webp)$`);
  const foreign = assetPaths(request.document).filter((path) => !ownAsset.test(path));
  if (foreign.length > 0) {
    throw new InvalidDesignError("The design uses files that aren't yours");
  }

  // No server-side font metrics yet, so text overflow is checked in the browser
  // (and again by the print-file engine before anything is printed).
  const issues = validateDesign(request.document, {
    printArea: ctx.printArea,
    minDpi: ctx.product.printSpec.dpi,
  });
  const mismatch = issues.find((i) => i.code === "CANVAS_MISMATCH");
  if (mismatch) throw new InvalidDesignError(mismatch.message, [mismatch]);

  const write = {
    userId,
    productId: ctx.product.id,
    name: request.name,
    config: ctx.config,
    document: request.document,
  };

  if (!designId) return { id: await insertDesign(userDb, write), issues };

  const updated = await updateDesign(userDb, designId, write);
  if (!updated) throw new DesignNotFoundError("Design not found");
  return { id: designId, issues };
}
