import { describe, expect, it } from "vitest";
import { constrainToSafeArea, rotatedBounds, safeRect } from "./geometry";
import {
  designDocumentSchema,
  type DesignDocument,
  type ImageElement,
  type PrintArea,
  type TextElement,
} from "./schema";
import { fitText, MM_PER_PT, type MeasureText } from "./text-fit";
import { effectiveDpi, hasBlockingIssues, validateDesign } from "./validate";
import { applyRecord, extractFields } from "./variable-data";

// Fake monospace ruler: every glyph is 0.6 em wide. Real fonts are measured by the caller.
const mono: MeasureText = (line, font) => Array.from(line).length * 0.6 * font.sizeMm;

// A 100 × 60 mm board with 5 mm safe margin → safe area (5, 5, 90 × 50).
const AREA: PrintArea = { widthMm: 100, heightMm: 60, bleedMm: 3, safeMarginMm: 5 };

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

const image = (overrides: Partial<ImageElement> = {}): ImageElement => ({
  id: "i1",
  type: "image",
  x: 10,
  y: 10,
  width: 50.8, // 2 inches
  height: 25.4, // 1 inch
  rotation: 0,
  locked: false,
  assetPath: "user/logo.png",
  naturalWidthPx: 600,
  naturalHeightPx: 300,
  ...overrides,
});

const doc = (elements: DesignDocument["elements"]): DesignDocument => ({
  version: 1,
  canvas: { ...AREA, background: "#FFFFFF" },
  elements,
});

const validate = (d: DesignDocument) =>
  validateDesign(d, { printArea: AREA, measure: mono, minDpi: 300 });

describe("geometry", () => {
  it("computes the safe area", () => {
    expect(safeRect(AREA)).toEqual({ x: 5, y: 5, width: 90, height: 50 });
  });

  it("swaps width and height at 90°", () => {
    const b = rotatedBounds({ x: 0, y: 0, width: 40, height: 10, rotation: 90 });
    expect(b.width).toBeCloseTo(10);
    expect(b.height).toBeCloseTo(40);
  });

  it("grows a square to its diagonal at 45°", () => {
    expect(rotatedBounds({ x: 0, y: 0, width: 10, height: 10, rotation: 45 }).width).toBeCloseTo(
      14.142,
      3,
    );
  });
});

describe("constrainToSafeArea", () => {
  it("leaves an element that is already inside untouched", () => {
    const el = text();
    expect(constrainToSafeArea(el, AREA)).toEqual(el);
  });

  it("pulls an element back inside from the left edge", () => {
    expect(constrainToSafeArea(text({ x: -10 }), AREA)).toMatchObject({ x: 5, y: 10 });
  });

  it("scales an oversized element down, keeping its aspect ratio", () => {
    const out = constrainToSafeArea(text({ x: 0, width: 200, height: 20 }), AREA);
    expect(out.width).toBeCloseTo(90); // 200 × 0.45
    expect(out.height).toBeCloseTo(9); // 20 × 0.45
    expect(out.x).toBeCloseTo(5);
  });

  it("uses the ROTATED size: a 40×10 box at 90° near the right edge", () => {
    // Centre (100, 30); rotated half-size (5, 20) → centre must be ≤ 95 − 5 = 90.
    const out = constrainToSafeArea(
      text({ x: 80, y: 25, width: 40, height: 10, rotation: 90 }),
      AREA,
    );
    expect(out.x).toBeCloseTo(70);
    expect(out.y).toBeCloseTo(25);
  });

  it("produces a result that always passes validation", () => {
    for (const rotation of [0, 15, 45, 90, 137, -30]) {
      const out = constrainToSafeArea(
        text({ x: 70, y: 40, width: 80, height: 30, rotation }),
        AREA,
      );
      expect(validate(doc([out])).filter((i) => i.code === "OUTSIDE_SAFE_AREA")).toEqual([]);
    }
  });
});

describe("fitText", () => {
  it("keeps the chosen size when the text fits", () => {
    // 5 glyphs × 0.6 × 12.7 mm = 38.1 mm ≤ 50; height 12.7 × 1.2 = 15.24 ≤ 20
    expect(fitText(text(), mono)).toMatchObject({ fontSizePt: 36, tracking: 0, fits: true });
  });

  it("tightens tracking first when that is enough", () => {
    // 10 glyphs at 20 pt = 42.33 mm in a 41 mm box → needs tracking ≤ −21
    const out = fitText(text({ text: "ABCDEFGHIJ", fontSizePt: 20, width: 41 }), mono);
    expect(out).toMatchObject({ fontSizePt: 20, tracking: -21, fits: true });
  });

  it("then shrinks the font in 0.1 pt steps at the tightest tracking", () => {
    // At −50 tracking width = size × (7.2 − 0.55) ≤ 50 mm → size ≤ 21.31 pt
    const out = fitText(text({ text: "MARATHON2026" }), mono);
    expect(out).toMatchObject({ fontSizePt: 21.3, tracking: -50, fits: true });
    expect(out.widthMm).toBeLessThanOrEqual(50);
  });

  it("fits height too (two lines)", () => {
    // 2 lines × size × 1.2 ≤ 10 mm → size ≤ 11.81 pt
    const out = fitText(
      text({
        text: "A\nB",
        height: 10,
        fit: { shrinkToFit: true, minFontSizePt: 6, maxFontSizePt: 72, minTracking: 0 },
      }),
      mono,
    );
    expect(out).toMatchObject({ fontSizePt: 11.8, fits: true, lines: ["A", "B"] });
  });

  it("never goes below the minimum — reports overflow instead", () => {
    const out = fitText(text({ text: "X".repeat(100) }), mono);
    expect(out).toMatchObject({ fontSizePt: 12, tracking: -50, fits: false });
  });

  it("does not shrink when shrink-to-fit is off", () => {
    const out = fitText(
      text({
        text: "MARATHON2026",
        fit: { shrinkToFit: false, minFontSizePt: 12, maxFontSizePt: 72, minTracking: -50 },
      }),
      mono,
    );
    expect(out).toMatchObject({ fontSizePt: 36, tracking: 0, fits: false });
  });

  it("counts an emoji as one glyph", () => {
    expect(fitText(text({ text: "🏁🏁" }), mono).widthMm).toBeCloseTo(2 * 0.6 * 36 * MM_PER_PT);
  });
});

describe("validateDesign", () => {
  it("passes a clean design", () => {
    // image bottom edge = 25 + 25.4 = 50.4 mm, inside the 55 mm safe limit
    expect(validate(doc([text(), image({ x: 40, y: 25 })]))).toEqual([]);
  });

  it("flags an element outside the safe area", () => {
    const issues = validate(doc([text({ x: 60 })])); // right edge 110 > 95
    expect(issues).toEqual([
      expect.objectContaining({ code: "OUTSIDE_SAFE_AREA", elementId: "t1", severity: "error" }),
    ]);
    expect(hasBlockingIssues(issues)).toBe(true);
  });

  it("flags text that cannot fit even at the minimum", () => {
    expect(validate(doc([text({ text: "X".repeat(100) })])).map((i) => i.code)).toEqual([
      "TEXT_OVERFLOW",
    ]);
  });

  it("flags a font size outside the placeholder limits", () => {
    expect(validate(doc([text({ fontSizePt: 8 })])).map((i) => i.code)).toEqual([
      "FONT_SIZE_OUT_OF_RANGE",
    ]);
  });

  it("warns (but does not block) on empty text and low-resolution images", () => {
    const issues = validate(
      doc([text({ text: "  " }), image({ width: 50.8 * 2, height: 25.4 * 2, x: -100 })]),
    );
    expect(issues.map((i) => [i.code, i.severity])).toContainEqual(["EMPTY_TEXT", "warning"]);
    expect(issues.map((i) => [i.code, i.severity])).toContainEqual(["LOW_RESOLUTION", "warning"]);
  });

  it("rejects a canvas that doesn't match the product (client tampering)", () => {
    const tampered = { ...doc([]), canvas: { ...AREA, widthMm: 500, background: "#FFFFFF" } };
    expect(validate(tampered).map((i) => i.code)).toEqual(["CANVAS_MISMATCH"]);
  });
});

describe("effectiveDpi", () => {
  it("is 300 for 600 px across 2 inches, 150 at double the size", () => {
    expect(effectiveDpi(image())).toBeCloseTo(300);
    expect(effectiveDpi(image({ width: 101.6, height: 50.8 }))).toBeCloseTo(150);
  });
});

describe("variable data", () => {
  const bib = doc([
    text({ id: "num", text: "{{bib_number}}" }),
    text({ id: "name", text: "{{ first_name }} {{last_name}}" }),
    image(),
  ]);

  it("lists the CSV columns a design needs", () => {
    expect(extractFields(bib)).toEqual(["bib_number", "first_name", "last_name"]);
  });

  it("fills one row and reports missing columns", () => {
    const { doc: merged, missing } = applyRecord(bib, { bib_number: "042", first_name: "Asha" });
    expect(merged.elements.map((e) => (e.type === "text" ? e.text : e.type))).toEqual([
      "042",
      "Asha ",
      "image",
    ]);
    expect(missing).toEqual(["last_name"]);
    expect(bib.elements[0]).toMatchObject({ text: "{{bib_number}}" }); // original untouched
  });
});

describe("designDocumentSchema", () => {
  it("accepts a valid document and fills defaults", () => {
    const { rotation, locked, ...minimal } = text();
    void rotation;
    void locked;
    const parsed = designDocumentSchema.parse({ ...doc([]), elements: [minimal] });
    expect(parsed.elements[0]).toMatchObject({ rotation: 0, locked: false });
  });

  it.each([
    ["unknown font", { fontFamily: "comic-sans" }],
    ["bad colour", { color: "red" }],
    [
      "min font > max font",
      { fit: { shrinkToFit: true, minFontSizePt: 40, maxFontSizePt: 20, minTracking: 0 } },
    ],
    ["NaN position", { x: Number.NaN }],
  ])("rejects %s", (_label, override) => {
    expect(
      designDocumentSchema.safeParse(doc([text(override as Partial<TextElement>)])).success,
    ).toBe(false);
  });

  it("rejects duplicate element ids", () => {
    expect(designDocumentSchema.safeParse(doc([text(), text()])).success).toBe(false);
  });
});
