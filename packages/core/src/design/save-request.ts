import { z } from "zod";
import { designDocumentSchema, type DesignDocument } from "./schema";

/**
 * Body of POST /api/v1/designs and PUT /api/v1/designs/:id (web and mobile).
 * Checks shape only; the server then re-validates the configuration with the
 * pricing engine, derives the print area itself and checks asset ownership.
 */
const codePattern = /^[a-z0-9-]{1,50}$/;

export const designConfigSchema = z.object({
  widthMm: z.number().positive().nullable(),
  heightMm: z.number().positive().nullable(),
  options: z
    .record(z.string().regex(codePattern), z.string().regex(codePattern))
    .refine((o) => Object.keys(o).length <= 20, { error: "Too many options" }),
});

export const saveDesignRequestSchema = z.object({
  productSlug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: "productSlug is not valid" }),
  name: z.string().trim().min(1, { error: "Give your design a name" }).max(100),
  config: designConfigSchema,
  document: designDocumentSchema,
});

export type DesignConfig = z.infer<typeof designConfigSchema>;
export type SaveDesignRequest = z.infer<typeof saveDesignRequestSchema>;

/** Every uploaded file a design references (to check ownership and sign URLs). */
export function assetPaths(doc: DesignDocument): string[] {
  return [...new Set(doc.elements.flatMap((e) => (e.type === "image" ? [e.assetPath] : [])))];
}
