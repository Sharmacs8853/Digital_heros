import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { create as createFont, type Font } from "fontkit";
import type { FontFamily, MeasureText } from "@dh/core";

/**
 * Server-side fonts for the print engine (assets/fonts, OFL — see README there).
 * The SAME families as the browser editor, measured with full OpenType shaping
 * (kerning, ligatures) like the browser, so text is fitted the same way in the
 * editor, the proof and the print file (ADR-020).
 */

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");

/** Family names inside the TTF files — what the SVG font-family must say. */
export const FONT_FAMILY_NAMES: Record<FontFamily, string> = {
  inter: "Inter",
  "space-grotesk": "Space Grotesk",
  "jetbrains-mono": "JetBrains Mono",
};

const FILES: Record<FontFamily, Record<400 | 700, string>> = {
  inter: { 400: "inter-400.ttf", 700: "inter-700.ttf" },
  "space-grotesk": { 400: "space-grotesk-400.ttf", 700: "space-grotesk-700.ttf" },
  "jetbrains-mono": { 400: "jetbrains-mono-400.ttf", 700: "jetbrains-mono-700.ttf" },
};

/** Absolute paths of every font file (for the SVG renderer). */
export const fontFilePaths = (): string[] =>
  Object.values(FILES).flatMap((weights) =>
    Object.values(weights).map((f) => path.join(FONT_DIR, f)),
  );

let measurePromise: Promise<MeasureText> | null = null;

/** MeasureText backed by the real font files. */
export function loadServerMeasure(): Promise<MeasureText> {
  measurePromise ??= (async () => {
    const fonts = new Map<string, Font>();
    await Promise.all(
      (Object.keys(FILES) as FontFamily[]).flatMap((family) =>
        ([400, 700] as const).map(async (weight) => {
          const font = createFont(await readFile(path.join(FONT_DIR, FILES[family][weight])));
          if (font.familyName !== FONT_FAMILY_NAMES[family]) {
            throw new Error(`Font file for ${family} ${weight} is "${font.familyName}"`);
          }
          fonts.set(`${family}:${weight}`, font);
        }),
      ),
    );

    const cache = new Map<string, number>();
    return (line, spec) => {
      const key = `${spec.family}:${spec.weight}`;
      const font = fonts.get(key);
      if (!font) throw new Error(`Font ${key} is not loaded`);
      // Width per mm of font size, cached: fitting measures the same line many times.
      const cacheKey = `${key}|${line}`;
      let perMm = cache.get(cacheKey);
      if (perMm === undefined) {
        perMm = font.layout(line).advanceWidth / font.unitsPerEm;
        cache.set(cacheKey, perMm);
      }
      return perMm * spec.sizeMm;
    };
  })();
  measurePromise.catch(() => {
    measurePromise = null; // allow a retry after a transient failure
  });
  return measurePromise;
}
