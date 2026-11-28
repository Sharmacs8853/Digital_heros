import { z } from "zod";

/**
 * The design document: a versioned JSON scene graph shared by the browser editor,
 * the server print-file engine and a future mobile app.
 *
 * Coordinate system: millimetres on the TRIM box. (0, 0) is the top-left corner of
 * the finished product; x grows right, y grows down. Bleed extends beyond the trim
 * box on every side; the SAFE area is the trim box inset by `safeMarginMm`.
 * An element's (x, y) is the top-left of its UNROTATED box; rotation (degrees,
 * clockwise) is about the box centre.
 */

export const DESIGN_SCHEMA_VERSION = 1;

/** Fonts available in BOTH the browser and the server renderer. */
export const FONT_FAMILIES = ["inter", "space-grotesk", "jetbrains-mono"] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

export const DESIGN_LIMITS = {
  maxElements: 50,
  maxTextLength: 500,
  maxCanvasMm: 5000,
  minElementMm: 1,
} as const;

const finite = () => z.number({ error: "Must be a number" }).finite();
const lengthMm = () => finite().min(DESIGN_LIMITS.minElementMm).max(DESIGN_LIMITS.maxCanvasMm);

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, { error: "Colour must look like #1A2B3C" });

const elementBase = {
  id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, { error: "Invalid element id" }),
  x: finite(),
  y: finite(),
  width: lengthMm(),
  height: lengthMm(),
  rotation: finite().min(-360).max(360).default(0),
  locked: z.boolean().default(false),
};

/**
 * Per-placeholder fitting rules (PRD §4, §7). When text does not fit its box:
 * 1) tighten tracking down to `minTracking`, then 2) shrink the font down to
 * `minFontSizePt`. Never below — an overflow is reported instead.
 */
export const textFitSchema = z
  .object({
    shrinkToFit: z.boolean().default(true),
    minFontSizePt: finite().min(4).max(500),
    maxFontSizePt: finite().min(4).max(500),
    /** Tightest tracking allowed, in 1/1000 em (InDesign units). */
    minTracking: z.number().int().min(-200).max(0).default(0),
  })
  .refine((f) => f.minFontSizePt <= f.maxFontSizePt, {
    error: "minFontSizePt must not exceed maxFontSizePt",
  });

export const textElementSchema = z.object({
  ...elementBase,
  type: z.literal("text"),
  /** May contain {{field}} placeholders for CSV variable-data merge. "\n" = new line. */
  text: z.string().max(DESIGN_LIMITS.maxTextLength, { error: "Text is too long" }),
  fontFamily: z.enum(FONT_FAMILIES, { error: "Font is not available" }),
  fontWeight: z.union([z.literal(400), z.literal(700)]).default(400),
  /** The size the customer chose; fitting may print it smaller (never larger). */
  fontSizePt: finite().min(4).max(500),
  /** Letter spacing in 1/1000 em. */
  tracking: z.number().int().min(-200).max(500).default(0),
  lineHeight: finite().min(0.8).max(3).default(1.2),
  align: z.enum(["left", "center", "right"]).default("center"),
  color: hexColorSchema,
  fit: textFitSchema,
});

export const imageElementSchema = z.object({
  ...elementBase,
  type: z.literal("image"),
  /** Storage path of the uploaded asset (resolved to a signed URL when rendering). */
  assetPath: z.string().min(1).max(300),
  /** Pixel size of the source, used to compute the effective print DPI. */
  naturalWidthPx: z.number().int().positive(),
  naturalHeightPx: z.number().int().positive(),
});

export const designElementSchema = z.discriminatedUnion("type", [
  textElementSchema,
  imageElementSchema,
]);

/** The printable surface. Comes from the product (and its size), never from the client. */
export const printAreaSchema = z
  .object({
    widthMm: lengthMm(),
    heightMm: lengthMm(),
    bleedMm: finite().min(0).max(20),
    safeMarginMm: finite().min(0).max(50),
  })
  .refine((a) => 2 * a.safeMarginMm < Math.min(a.widthMm, a.heightMm), {
    error: "Safe margin leaves no printable area",
  });

export const designDocumentSchema = z
  .object({
    version: z.literal(DESIGN_SCHEMA_VERSION),
    canvas: printAreaSchema.and(z.object({ background: hexColorSchema })),
    elements: z
      .array(designElementSchema)
      .max(DESIGN_LIMITS.maxElements, { error: "Too many elements" }),
  })
  .refine((d) => new Set(d.elements.map((e) => e.id)).size === d.elements.length, {
    error: "Element ids must be unique",
  });

export type TextFit = z.infer<typeof textFitSchema>;
export type TextElement = z.infer<typeof textElementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type DesignElement = z.infer<typeof designElementSchema>;
export type PrintArea = z.infer<typeof printAreaSchema>;
export type DesignDocument = z.infer<typeof designDocumentSchema>;
