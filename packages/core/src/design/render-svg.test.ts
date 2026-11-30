import { describe, expect, it } from "vitest";
import { layoutText, renderDesignSvg } from "./render-svg";
import type { DesignDocument, TextElement } from "./schema";
import type { MeasureText } from "./text-fit";

const mono: MeasureText = (line, font) => Array.from(line).length * 0.6 * font.sizeMm;

const text = (overrides: Partial<TextElement> = {}): TextElement => ({
  id: "t1",
  type: "text",
  x: 10,
  y: 10,
  width: 50,
  height: 20,
  rotation: 0,
  locked: false,
  text: "HELLO",
  fontFamily: "inter",
  fontWeight: 700,
  fontSizePt: 36,
  tracking: 0,
  lineHeight: 1.2,
  align: "center",
  color: "#16180F",
  fit: { shrinkToFit: true, minFontSizePt: 12, maxFontSizePt: 72, minTracking: -50 },
  ...overrides,
});

const doc = (elements: DesignDocument["elements"]): DesignDocument => ({
  version: 1,
  canvas: { widthMm: 100, heightMm: 60, bleedMm: 3, safeMarginMm: 5, background: "#FFFFFF" },
  elements,
});

const options = {
  measure: mono,
  fontFamilyName: () => "Inter",
  imageHref: (path: string) => (path === "missing.png" ? null : `data:image/png;base64,${path}`),
  pxPerMm: 300 / 25.4,
};

describe("layoutText", () => {
  it("centres a single line in its box", () => {
    const layout = layoutText(text(), mono);
    expect(layout.anchor).toBe("middle");
    expect(layout.x).toBeCloseTo(35); // 10 + 50 / 2
    expect(layout.lines).toEqual([{ text: "HELLO", y: expect.closeTo(20, 5) }]); // 10 + 20 / 2
  });

  it("uses the fitted size, not the chosen one", () => {
    expect(layoutText(text({ text: "MARATHON2026" }), mono)).toMatchObject({
      fontSizePt: 21.3,
      tracking: -50,
      fits: true,
    });
  });
});

describe("renderDesignSvg", () => {
  it("covers the full bleed area at the requested resolution", () => {
    const svg = renderDesignSvg(doc([]), options);
    // (100 + 2×3) × (60 + 2×3) mm at 300 DPI
    expect(svg).toContain('width="1252" height="780"');
    expect(svg).toContain('viewBox="-3 -3 106 66"');
    expect(svg).toContain('fill="#FFFFFF"');
  });

  it("renders text with the fitted font size and rotation", () => {
    const svg = renderDesignSvg(doc([text({ rotation: 15 })]), options);
    expect(svg).toContain('transform="rotate(15 35 20)"');
    expect(svg).toContain('font-family="Inter"');
    expect(svg).toContain(">HELLO</tspan>");
  });

  it("escapes customer text so it can't break the SVG", () => {
    const svg = renderDesignSvg(doc([text({ text: '<script>"&' })]), options);
    expect(svg).toContain('&lt;script&gt;"&amp;');
    expect(svg).not.toContain("<script>");
  });

  it("embeds images and skips ones that couldn't be loaded", () => {
    const image = {
      id: "i1",
      type: "image" as const,
      x: 5,
      y: 5,
      width: 20,
      height: 10,
      rotation: 0,
      locked: false,
      naturalWidthPx: 400,
      naturalHeightPx: 200,
    };
    const svg = renderDesignSvg(
      doc([
        { ...image, assetPath: "abc" },
        { ...image, id: "i2", assetPath: "missing.png" },
      ]),
      options,
    );
    expect(svg).toContain('href="data:image/png;base64,abc"');
    expect(svg.match(/<image/g)).toHaveLength(1);
  });
});
