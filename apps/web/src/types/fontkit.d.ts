// Minimal typings for the parts of fontkit 3 the print engine uses (it ships none).
declare module "fontkit" {
  export interface GlyphRun {
    /** Total advance of the shaped run, in font units (kerning + ligatures applied). */
    advanceWidth: number;
  }

  export interface Font {
    familyName: string;
    unitsPerEm: number;
    layout(text: string, features?: string[] | Record<string, boolean>): GlyphRun;
  }

  export function create(buffer: Uint8Array, postscriptName?: string): Font;
}
