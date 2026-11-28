import { z } from "zod";

/**
 * Shapes of the `products.size_rules` / `products.qty_rules` jsonb columns.
 * The server parses DB rows with these, so bad admin data fails loudly, not silently.
 */

const positiveInt = z.number().int().positive();

export const sizeRulesSchema = z
  .object({
    minWidthMm: positiveInt,
    maxWidthMm: positiveInt,
    minHeightMm: positiveInt,
    maxHeightMm: positiveInt,
    stepMm: positiveInt,
  })
  .refine((r) => r.minWidthMm <= r.maxWidthMm && r.minHeightMm <= r.maxHeightMm, {
    error: "min must not exceed max",
  });

export const qtyRulesSchema = z
  .object({
    min: positiveInt,
    max: positiveInt,
    step: positiveInt,
  })
  .refine((r) => r.min <= r.max, { error: "min must not exceed max" });

export type SizeRules = z.infer<typeof sizeRulesSchema>;
export type QtyRules = z.infer<typeof qtyRulesSchema>;

/**
 * Body of POST /api/v1/pricing/quote and POST /api/v1/quotes (web and mobile).
 * Only checks the SHAPE. Product-specific rules (ranges, steps, option codes)
 * are checked by calculatePrice, which reports them per field.
 */
export const quoteRequestSchema = z.object({
  productSlug: z
    .string({ error: "productSlug is required" })
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: "productSlug is not valid" })
    .max(100),
  widthMm: z.number({ error: "widthMm must be a number" }).nullish(),
  heightMm: z.number({ error: "heightMm must be a number" }).nullish(),
  quantity: z.number({ error: "quantity must be a number" }),
  options: z
    .record(z.string().max(50), z.string().max(50), { error: "options must be an object" })
    .refine((o) => Object.keys(o).length <= 20, { error: "Too many options" })
    .default({}),
});

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;
