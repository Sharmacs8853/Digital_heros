import type { FontFamily, TextElement } from "./schema";

/** 1 pt = 1/72 inch = 0.3528 mm. */
export const MM_PER_PT = 25.4 / 72;

export type FontSpec = Readonly<{ family: FontFamily; weight: 400 | 700; sizeMm: number }>;

/**
 * Advance width of ONE line in mm, with no letter spacing. Injected so the same
 * fitting logic runs everywhere: the browser measures with canvas, the server with
 * the font files, tests with a fake ruler.
 */
export type MeasureText = (line: string, font: FontSpec) => number;

export type FitResult = Readonly<{
  /** Size and tracking to render with. */
  fontSizePt: number;
  tracking: number;
  lines: readonly string[];
  /** Rendered block size at that size and tracking. */
  widthMm: number;
  heightMm: number;
  /** False = the text overflows its box even at the minimum size and tracking. */
  fits: boolean;
}>;

type Fittable = Pick<
  TextElement,
  | "text"
  | "fontFamily"
  | "fontWeight"
  | "fontSizePt"
  | "tracking"
  | "lineHeight"
  | "width"
  | "height"
  | "fit"
>;

const FONT_STEP_PT = 0.1;

/** Size of the text block at a given font size and tracking. */
export function measureBlock(
  el: Fittable,
  fontSizePt: number,
  tracking: number,
  measure: MeasureText,
) {
  const sizeMm = fontSizePt * MM_PER_PT;
  const lines = el.text.split("\n");
  const font: FontSpec = { family: el.fontFamily, weight: el.fontWeight, sizeMm };

  let widthMm = 0;
  for (const line of lines) {
    const glyphs = Array.from(line).length; // counts emoji / accents as one character
    const spacing = Math.max(0, glyphs - 1) * (tracking / 1000) * sizeMm;
    widthMm = Math.max(widthMm, measure(line, font) + spacing);
  }
  return { lines, widthMm, heightMm: lines.length * sizeMm * el.lineHeight };
}

/**
 * Per-placeholder fitting (PRD §4, §7): keep the chosen size if it fits; otherwise
 * tighten tracking, then shrink the font in 0.1 pt steps, never below the minimums.
 * Deterministic, so the proof and the print file always agree.
 */
export function fitText(el: Fittable, measure: MeasureText): FitResult {
  const result = (fontSizePt: number, tracking: number): FitResult => {
    const block = measureBlock(el, fontSizePt, tracking, measure);
    return {
      fontSizePt,
      tracking,
      lines: block.lines,
      widthMm: block.widthMm,
      heightMm: block.heightMm,
      fits: block.widthMm <= el.width + 1e-9 && block.heightMm <= el.height + 1e-9,
    };
  };

  const start = Math.min(el.fontSizePt, el.fit.maxFontSizePt);
  const asChosen = result(start, el.tracking);
  if (asChosen.fits || !el.fit.shrinkToFit) return asChosen;

  // 1) Tighten tracking (largest tracking that fits, in whole units).
  const minTracking = Math.min(el.tracking, el.fit.minTracking);
  if (minTracking < el.tracking && result(start, minTracking).fits) {
    let lo = minTracking; // fits
    let hi = el.tracking; // doesn't
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (result(start, mid).fits) lo = mid;
      else hi = mid;
    }
    return result(start, lo);
  }

  // 2) Shrink the font at the tightest tracking (largest size that fits, 0.1 pt steps).
  const minSize = Math.min(start, el.fit.minFontSizePt);
  const atMin = result(minSize, minTracking);
  if (!atMin.fits) return atMin; // overflow even at the limits: report it

  let lo = Math.round(minSize / FONT_STEP_PT); // fits, in tenths of a point
  let hi = Math.round(start / FONT_STEP_PT); // doesn't
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (result(mid * FONT_STEP_PT, minTracking).fits) lo = mid;
    else hi = mid;
  }
  return result(Number((lo * FONT_STEP_PT).toFixed(1)), minTracking);
}
