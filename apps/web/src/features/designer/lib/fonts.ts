import { FONT_FAMILIES, type FontFamily, type MeasureText } from "@dh/core";

/** CSS variables set on <html> by next/font in app/layout.tsx. */
const FONT_CSS_VARIABLE: Record<FontFamily, string> = {
  inter: "--font-inter",
  "space-grotesk": "--font-space-grotesk",
  "jetbrains-mono": "--font-jetbrains-mono",
};

export const FONT_LABELS: Record<FontFamily, string> = {
  inter: "Inter",
  "space-grotesk": "Space Grotesk",
  "jetbrains-mono": "JetBrains Mono",
};

/** For SVG / CSS: `font-family: var(--font-inter)`. */
export const fontCss = (family: FontFamily) => `var(${FONT_CSS_VARIABLE[family]})`;

const REFERENCE_PX = 100;

/**
 * Loads every designer font (both weights), then returns a MeasureText backed by
 * canvas measureText. Measuring before the fonts load would use fallback metrics
 * and fit the text wrongly, so callers must await this.
 */
export async function loadBrowserMeasure(): Promise<MeasureText> {
  const style = getComputedStyle(document.documentElement);
  const families = Object.fromEntries(
    FONT_FAMILIES.map((f) => [
      f,
      style.getPropertyValue(FONT_CSS_VARIABLE[f]).trim() || "sans-serif",
    ]),
  ) as Record<FontFamily, string>;

  await Promise.all(
    FONT_FAMILIES.flatMap((f) =>
      [400, 700].map((weight) => document.fonts.load(`${weight} 16px ${families[f]}`)),
    ),
  );

  const context = document.createElement("canvas").getContext("2d");
  if (!context) throw new Error("Canvas 2D is not available");

  // Width of a line at 1 mm font size, cached: fitting measures the same line many times.
  const cache = new Map<string, number>();
  return (line, font) => {
    const key = `${font.family}|${font.weight}|${line}`;
    let perMm = cache.get(key);
    if (perMm === undefined) {
      context.font = `${font.weight} ${REFERENCE_PX}px ${families[font.family]}`;
      perMm = context.measureText(line).width / REFERENCE_PX;
      cache.set(key, perMm);
    }
    return perMm * font.sizeMm;
  };
}
