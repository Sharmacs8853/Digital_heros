import type { DesignDocument, FontFamily, TextElement } from "./schema";
import { fitText, MM_PER_PT, type MeasureText } from "./text-fit";

/**
 * Text layout shared by the browser editor and the server print engine, so a proof
 * and a print file place every line exactly where the editor showed it (ADR-012).
 */
export type TextLayout = {
  fontSizeMm: number;
  /** Letter spacing in mm (from tracking in 1/1000 em). */
  letterSpacingMm: number;
  anchor: "start" | "middle" | "end";
  /** x of the anchor point for every line. */
  x: number;
  /** One entry per line; y is the line's vertical centre (dominant-baseline: central). */
  lines: { text: string; y: number }[];
  fits: boolean;
  fontSizePt: number;
  tracking: number;
};

export function layoutText(el: TextElement, measure: MeasureText): TextLayout {
  const fit = fitText(el, measure);
  const sizeMm = fit.fontSizePt * MM_PER_PT;
  const spacing = (fit.tracking / 1000) * sizeMm;
  // SVG adds letter-spacing after the LAST glyph too; shift so the visible glyphs align.
  const x =
    el.align === "left"
      ? el.x
      : el.align === "center"
        ? el.x + el.width / 2 + spacing / 2
        : el.x + el.width + spacing;
  const top = el.y + (el.height - fit.heightMm) / 2;

  return {
    fontSizeMm: sizeMm,
    letterSpacingMm: spacing,
    anchor: el.align === "left" ? "start" : el.align === "center" ? "middle" : "end",
    x,
    lines: fit.lines.map((text, i) => ({ text, y: top + (i + 0.5) * sizeMm * el.lineHeight })),
    fits: fit.fits,
    fontSizePt: fit.fontSizePt,
    tracking: fit.tracking,
  };
}

export type RenderSvgOptions = {
  measure: MeasureText;
  /** Font-family name the renderer knows, e.g. "Inter" for "inter". */
  fontFamilyName: (family: FontFamily) => string;
  /** URL / data URI for an uploaded image, or null if it couldn't be loaded. */
  imageHref: (assetPath: string) => string | null;
  /** Output pixels per millimetre (sets the SVG width/height attributes). */
  pxPerMm: number;
};

/**
 * The design as a standalone SVG string covering the FULL bleed area, in millimetres.
 * Used server-side for proofs and print files; no guides, no handles.
 */
export function renderDesignSvg(doc: DesignDocument, options: RenderSvgOptions): string {
  const { canvas } = doc;
  const b = canvas.bleedMm;
  const w = canvas.widthMm + 2 * b;
  const h = canvas.heightMm + 2 * b;
  const px = (mm: number) => Math.round(mm * options.pxPerMm);

  const body = doc.elements
    .map((el) => {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const transform = el.rotation
        ? ` transform="rotate(${num(el.rotation)} ${num(cx)} ${num(cy)})"`
        : "";

      if (el.type === "image") {
        const href = options.imageHref(el.assetPath);
        if (!href) return "";
        return (
          `<g${transform}><image href="${attr(href)}" x="${num(el.x)}" y="${num(el.y)}" ` +
          `width="${num(el.width)}" height="${num(el.height)}" preserveAspectRatio="none"/></g>`
        );
      }

      const layout = layoutText(el, options.measure);
      const tspans = layout.lines
        .map((line) => `<tspan x="${num(layout.x)}" y="${num(line.y)}">${text(line.text)}</tspan>`)
        .join("");
      return (
        `<g${transform}><text text-anchor="${layout.anchor}" dominant-baseline="central" ` +
        `fill="${attr(el.color)}" font-family="${attr(options.fontFamilyName(el.fontFamily))}" ` +
        `font-size="${num(layout.fontSizeMm)}" font-weight="${el.fontWeight}" ` +
        `letter-spacing="${num(layout.letterSpacingMm)}" xml:space="preserve">${tspans}</text></g>`
      );
    })
    .join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px(w)}" height="${px(h)}" ` +
    `viewBox="${num(-b)} ${num(-b)} ${num(w)} ${num(h)}">` +
    `<rect x="${num(-b)}" y="${num(-b)}" width="${num(w)}" height="${num(h)}" fill="${attr(canvas.background)}"/>` +
    body +
    `</svg>`
  );
}

/** Compact, finite number formatting for SVG attributes. */
const num = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 10000) / 10000) : "0");

const text = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (s: string) => text(s).replace(/"/g, "&quot;");
