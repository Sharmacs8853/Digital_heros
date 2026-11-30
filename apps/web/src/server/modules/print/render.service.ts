import "server-only";
import { Resvg } from "@resvg/resvg-js";
import { PDFDocument } from "pdf-lib";
import { assetPaths, renderDesignSvg, type DesignDocument } from "@dh/core";
import { FONT_FAMILY_NAMES, fontFilePaths, loadServerMeasure } from "./fonts";

const MM_PER_INCH = 25.4;
const PT_PER_MM = 72 / MM_PER_INCH;
/** Upper bound for one raster (≈ 8000 × 6000 px) to keep memory sane on serverless. */
const MAX_PIXELS = 50_000_000;

export type LoadedImage = { bytes: Uint8Array; mime: string };
export type ImageLoader = (assetPath: string) => Promise<LoadedImage | null>;

export type RenderedFiles = {
  png: Uint8Array;
  pdf: Uint8Array;
  widthPx: number;
  heightPx: number;
  /** Resolution actually used (lower than requested only for very large items). */
  dpi: number;
};

/**
 * The print-file engine (PRD §7): design document → production PNG + PDF, covering
 * the full bleed, at the product type's DPI. Runs on the server only.
 *  - Text is fitted with the real font files (same rules as the editor).
 *  - The PDF wraps the PNG at exact physical size with TrimBox/BleedBox set,
 *    so a printer's RIP knows where to cut.
 */
export async function renderDesignFiles(
  doc: DesignDocument,
  options: { dpi: number; loadImage: ImageLoader; title: string },
): Promise<RenderedFiles> {
  const { canvas } = doc;
  const fullWidthMm = canvas.widthMm + 2 * canvas.bleedMm;
  const fullHeightMm = canvas.heightMm + 2 * canvas.bleedMm;

  const requestedPixels =
    (fullWidthMm / MM_PER_INCH) * (fullHeightMm / MM_PER_INCH) * options.dpi ** 2;
  const dpi =
    requestedPixels > MAX_PIXELS
      ? Math.floor(options.dpi * Math.sqrt(MAX_PIXELS / requestedPixels))
      : options.dpi;

  const measure = await loadServerMeasure();
  const images = new Map<string, string>();
  await Promise.all(
    assetPaths(doc).map(async (p) => {
      const image = await options.loadImage(p);
      if (image)
        images.set(p, `data:${image.mime};base64,${Buffer.from(image.bytes).toString("base64")}`);
    }),
  );

  const svg = renderDesignSvg(doc, {
    measure,
    fontFamilyName: (family) => FONT_FAMILY_NAMES[family],
    imageHref: (p) => images.get(p) ?? null,
    pxPerMm: dpi / MM_PER_INCH,
  });

  const rendered = new Resvg(svg, {
    font: { fontFiles: fontFilePaths(), loadSystemFonts: false, defaultFontFamily: "Inter" },
    background: canvas.background,
  }).render();
  const png = new Uint8Array(rendered.asPng());

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(options.title);
  pdfDoc.setCreator("Digital Heroes print engine");
  pdfDoc.setProducer("Digital Heroes");
  const embedded = await pdfDoc.embedPng(png);
  const pageWidth = fullWidthMm * PT_PER_MM;
  const pageHeight = fullHeightMm * PT_PER_MM;
  const bleed = canvas.bleedMm * PT_PER_MM;
  const page = pdfDoc.addPage([pageWidth, pageHeight]);
  page.drawImage(embedded, { x: 0, y: 0, width: pageWidth, height: pageHeight });
  page.setBleedBox(0, 0, pageWidth, pageHeight);
  page.setTrimBox(bleed, bleed, pageWidth - 2 * bleed, pageHeight - 2 * bleed);
  const pdf = await pdfDoc.save();

  return { png, pdf, widthPx: rendered.width, heightPx: rendered.height, dpi };
}
