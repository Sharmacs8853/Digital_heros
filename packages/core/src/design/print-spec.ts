import { z } from "zod";
import { printAreaSchema, type PrintArea } from "./schema";

/**
 * Shape of `products.print_spec` (jsonb). Production settings per product type
 * (PRD §7: "defined bleed and resolution per product type") plus where the
 * designer's canvas comes from (ADR-014).
 */

const sizeSchema = z.object({
  widthMm: z.number().positive().max(5000),
  heightMm: z.number().positive().max(5000),
});

export const printSpecSchema = z.object({
  bleedMm: z.number().min(0).max(20),
  dpi: z.number().int().min(72).max(2400),
  outputs: z.array(z.enum(["pdf", "png"])).min(1),
  safeMarginMm: z.number().min(0).max(50).default(3),
  /** Canvas for products without a customer-chosen size (bibs, trophies). */
  printArea: sizeSchema.optional(),
  /** Canvas per option value, e.g. { size: { s: {…}, m: {…} } } for stamps. */
  printAreaByOption: z.record(z.string(), z.record(z.string(), sizeSchema)).optional(),
});

export type PrintSpec = z.infer<typeof printSpecSchema>;

export type PrintAreaSource = Readonly<{
  pricingModel: "area" | "fixed" | "per_item";
  printSpec: PrintSpec;
}>;

export type PrintAreaConfig = Readonly<{
  widthMm?: number | null;
  heightMm?: number | null;
  /** RESOLVED option codes (defaults filled in), e.g. from PriceBreakdown.selections. */
  options: Readonly<Record<string, string>>;
}>;

/**
 * The canvas for a configured product, or null when the product has no print area
 * defined (it can't be designed online yet). Order of precedence:
 *   area-priced → customer's width × height
 *   an option with its own print area (stamp size) → that
 *   product-wide printArea → that
 */
export function resolvePrintArea(
  source: PrintAreaSource,
  config: PrintAreaConfig,
): PrintArea | null {
  const spec = source.printSpec;
  let size: { widthMm: number; heightMm: number } | undefined;

  if (source.pricingModel === "area") {
    if (config.widthMm && config.heightMm) {
      size = { widthMm: config.widthMm, heightMm: config.heightMm };
    }
  } else {
    for (const [group, values] of Object.entries(spec.printAreaByOption ?? {})) {
      const chosen = config.options[group];
      if (chosen && values[chosen]) {
        size = values[chosen];
        break;
      }
    }
    size ??= spec.printArea;
  }
  if (!size) return null;

  // Throws if the margin leaves nothing printable — bad product data, caught early.
  return printAreaSchema.parse({ ...size, bleedMm: spec.bleedMm, safeMarginMm: spec.safeMarginMm });
}
