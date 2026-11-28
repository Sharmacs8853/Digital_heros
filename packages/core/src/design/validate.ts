import { isInside, rotatedBounds, safeRect } from "./geometry";
import type { DesignDocument, ImageElement, PrintArea } from "./schema";
import { fitText, type MeasureText } from "./text-fit";

export type DesignIssueCode =
  | "CANVAS_MISMATCH"
  | "OUTSIDE_SAFE_AREA"
  | "TEXT_OVERFLOW"
  | "FONT_SIZE_OUT_OF_RANGE"
  | "EMPTY_TEXT"
  | "LOW_RESOLUTION";

export type DesignIssue = Readonly<{
  code: DesignIssueCode;
  /** error = cannot be ordered; warning = allowed, but the customer should know. */
  severity: "error" | "warning";
  elementId: string | null;
  message: string;
}>;

export type ValidateDesignOptions = Readonly<{
  /** The print area the PRODUCT dictates (never trust the document's own canvas). */
  printArea: PrintArea;
  /**
   * Text measurer. Omit it where no font metrics are available (e.g. the save API
   * before the print engine ships fonts): TEXT_OVERFLOW is then not checked.
   */
  measure?: MeasureText;
  /** Minimum effective resolution for images, from the product's print_spec.dpi. */
  minDpi: number;
}>;

const MM_PER_INCH = 25.4;

/**
 * Full preflight of a design, run in the editor (live hints) and again on the server
 * before a design can be proofed or printed. Returns every issue; an empty list of
 * errors means the design is printable.
 */
export function validateDesign(doc: DesignDocument, options: ValidateDesignOptions): DesignIssue[] {
  const issues: DesignIssue[] = [];
  const { printArea, measure, minDpi } = options;

  const c = doc.canvas;
  if (
    c.widthMm !== printArea.widthMm ||
    c.heightMm !== printArea.heightMm ||
    c.bleedMm !== printArea.bleedMm ||
    c.safeMarginMm !== printArea.safeMarginMm
  ) {
    issues.push({
      code: "CANVAS_MISMATCH",
      severity: "error",
      elementId: null,
      message: `Design is ${c.widthMm}×${c.heightMm} mm but the product is ${printArea.widthMm}×${printArea.heightMm} mm`,
    });
  }

  const safe = safeRect(printArea);
  for (const el of doc.elements) {
    if (!isInside(rotatedBounds(el), safe)) {
      issues.push({
        code: "OUTSIDE_SAFE_AREA",
        severity: "error",
        elementId: el.id,
        message: "Element goes outside the printable area",
      });
    }

    if (el.type === "text") {
      if (el.text.trim() === "") {
        issues.push({
          code: "EMPTY_TEXT",
          severity: "warning",
          elementId: el.id,
          message: "Text box is empty",
        });
        continue;
      }
      if (el.fontSizePt < el.fit.minFontSizePt || el.fontSizePt > el.fit.maxFontSizePt) {
        issues.push({
          code: "FONT_SIZE_OUT_OF_RANGE",
          severity: "error",
          elementId: el.id,
          message: `Font size must be ${el.fit.minFontSizePt}–${el.fit.maxFontSizePt} pt`,
        });
      }
      if (measure && !fitText(el, measure).fits) {
        issues.push({
          code: "TEXT_OVERFLOW",
          severity: "error",
          elementId: el.id,
          message: "Text doesn’t fit its box even at the smallest allowed size",
        });
      }
    } else {
      const dpi = effectiveDpi(el);
      if (dpi < minDpi) {
        issues.push({
          code: "LOW_RESOLUTION",
          severity: "warning",
          elementId: el.id,
          message: `Image prints at ${Math.floor(dpi)} DPI (recommended ${minDpi}+), it may look blurry`,
        });
      }
    }
  }
  return issues;
}

/** Pixels per inch the image will actually print at (the lower of the two axes). */
export function effectiveDpi(
  el: Pick<ImageElement, "width" | "height" | "naturalWidthPx" | "naturalHeightPx">,
): number {
  return Math.min(
    el.naturalWidthPx / (el.width / MM_PER_INCH),
    el.naturalHeightPx / (el.height / MM_PER_INCH),
  );
}

export const hasBlockingIssues = (issues: readonly DesignIssue[]) =>
  issues.some((i) => i.severity === "error");
