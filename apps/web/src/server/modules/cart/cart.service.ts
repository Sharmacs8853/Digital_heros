import "server-only";
import {
  calculatePrice,
  hasBlockingIssues,
  InvalidConfigurationError,
  MAX_CART_LINES,
  resolvePrintArea,
  sumBreakdowns,
  validateDesign,
  type CartTotals,
  type ConfigurableProduct,
  type DesignConfig,
  type DesignDocument,
  type PriceBreakdown,
} from "@dh/core";
import type { Db } from "@/server/shared/db";
import { findProductBySlug } from "@/server/modules/pricing";
import {
  DesignNotFoundError,
  findDesignById,
  resolveDesignContext,
} from "@/server/modules/designs";
import {
  countCartItems,
  deleteCartItem,
  findCartRow,
  listCartRows,
  updateCartQuantity,
  upsertCartItem,
  type CartRow,
} from "./cart.repository";

/** Cart line not found for this user (→ 404). */
export class CartItemNotFoundError extends Error {
  override name = "CartItemNotFoundError";
}

/** The cart already has MAX_CART_LINES lines (→ 422). */
export class CartFullError extends Error {
  override name = "CartFullError";
}

export type CartLine = {
  id: string;
  quantity: number;
  designId: string;
  designName: string;
  productId: string | null;
  productSlug: string | null;
  productName: string | null;
  config: DesignConfig | null;
  /** The design as it is now; copied onto the order at checkout. */
  designDocument: DesignDocument | null;
  /** Live price, or null when the line can't be priced. */
  breakdown: PriceBreakdown | null;
  /** Why this line can't be checked out yet, or null when it's fine. */
  problem: string | null;
};

export type Cart = {
  lines: CartLine[];
  /** Totals of the lines that can be checked out. */
  totals: CartTotals | null;
  canCheckout: boolean;
};

/**
 * The caller's cart, every line priced LIVE with the same engine as the product page
 * (so it never shows a stale price) and preflighted. A line with a problem stays in
 * the cart with an explanation, but blocks checkout until it's fixed or removed.
 */
export async function getCart(userDb: Db, catalogDb: Db): Promise<Cart> {
  const rows = await listCartRows(userDb);
  const products = new Map<string, Promise<ConfigurableProduct | null>>();
  const productFor = (slug: string) => {
    if (!products.has(slug)) products.set(slug, findProductBySlug(catalogDb, slug));
    return products.get(slug)!;
  };

  const lines = await Promise.all(rows.map((row) => priceRow(row, productFor)));
  const ok = lines.filter((l) => l.breakdown && !l.problem);
  return {
    lines,
    totals: sumBreakdowns(ok.map((l) => l.breakdown!)),
    canCheckout: lines.length > 0 && ok.length === lines.length,
  };
}

async function priceRow(
  row: CartRow,
  productFor: (slug: string) => Promise<ConfigurableProduct | null>,
): Promise<CartLine> {
  const { design } = row;
  const line: CartLine = {
    id: row.id,
    quantity: row.quantity,
    designId: design.id,
    designName: design.name,
    productId: null,
    productSlug: design.productSlug,
    productName: design.productName,
    config: design.config,
    designDocument: design.document,
    breakdown: null,
    problem: null,
  };

  const product = design.productSlug ? await productFor(design.productSlug) : null;
  line.productId = product?.id ?? null;
  if (!product || !design.config || !design.document) {
    return { ...line, problem: "This product is no longer available. Remove it to continue." };
  }

  try {
    line.breakdown = calculatePrice(product, { ...design.config, quantity: row.quantity });
  } catch (error) {
    if (!(error instanceof InvalidConfigurationError)) throw error;
    return {
      ...line,
      problem: error.issues[0]?.message ?? "This configuration is no longer available",
    };
  }

  // Same preflight as the designer (text overflow is re-checked by the print engine).
  const printArea = resolvePrintArea(product, design.config);
  const issues = printArea
    ? validateDesign(design.document, { printArea, minDpi: product.printSpec.dpi })
    : [];
  if (!printArea || hasBlockingIssues(issues)) {
    return { ...line, problem: "The design has errors. Open it to fix them before checkout." };
  }
  return line;
}

/**
 * Add a saved design (or set its quantity if already there). The quantity is checked
 * against the product's rules now, so the cart never holds an unorderable line.
 */
export async function addToCart(
  userDb: Db,
  catalogDb: Db,
  userId: string,
  request: { designId: string; quantity: number },
): Promise<string> {
  const design = await findDesignById(userDb, request.designId); // RLS: own designs only
  if (!design) throw new DesignNotFoundError("Design not found");

  const ctx = await resolveDesignContext(catalogDb, design.productSlug, design.config);
  calculatePrice(ctx.product, { ...ctx.config, quantity: request.quantity }); // throws if invalid

  const existing = (await listCartRows(userDb)).some((r) => r.design.id === design.id);
  if (!existing && (await countCartItems(userDb)) >= MAX_CART_LINES) {
    throw new CartFullError(`A cart can hold up to ${MAX_CART_LINES} designs`);
  }
  return upsertCartItem(userDb, { userId, designId: design.id, quantity: request.quantity });
}

export async function setCartQuantity(
  userDb: Db,
  catalogDb: Db,
  itemId: string,
  quantity: number,
): Promise<void> {
  const row = await findCartRow(userDb, itemId);
  if (!row) throw new CartItemNotFoundError("Cart item not found");
  if (row.design.productSlug && row.design.config) {
    const ctx = await resolveDesignContext(catalogDb, row.design.productSlug, row.design.config);
    calculatePrice(ctx.product, { ...ctx.config, quantity }); // throws if invalid
  }
  if (!(await updateCartQuantity(userDb, itemId, quantity))) {
    throw new CartItemNotFoundError("Cart item not found");
  }
}

export async function removeFromCart(userDb: Db, itemId: string): Promise<void> {
  if (!(await deleteCartItem(userDb, itemId)))
    throw new CartItemNotFoundError("Cart item not found");
}
