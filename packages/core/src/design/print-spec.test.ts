import { describe, expect, it } from "vitest";
import { fromDesignSearch, toDesignSearch } from "./design-link";
import { printSpecSchema, resolvePrintArea } from "./print-spec";

// Mirrors supabase/seed.sql
const stampSpec = printSpecSchema.parse({
  bleedMm: 0,
  dpi: 1200,
  outputs: ["pdf", "png"],
  safeMarginMm: 1,
  printAreaByOption: {
    size: {
      s: { widthMm: 38, heightMm: 14 },
      m: { widthMm: 47, heightMm: 18 },
      l: { widthMm: 58, heightMm: 22 },
    },
  },
});
const stickerSpec = printSpecSchema.parse({
  bleedMm: 2,
  dpi: 300,
  outputs: ["pdf"],
  safeMarginMm: 2,
});
const bibSpec = printSpecSchema.parse({
  bleedMm: 3,
  dpi: 300,
  outputs: ["pdf"],
  safeMarginMm: 5,
  printArea: { widthMm: 200, heightMm: 150 },
});

describe("resolvePrintArea", () => {
  it("uses the customer's size for area products", () => {
    expect(
      resolvePrintArea(
        { pricingModel: "area", printSpec: stickerSpec },
        { widthMm: 50, heightMm: 80, options: {} },
      ),
    ).toEqual({ widthMm: 50, heightMm: 80, bleedMm: 2, safeMarginMm: 2 });
  });

  it("uses the chosen option's print area (stamp size M)", () => {
    expect(
      resolvePrintArea(
        { pricingModel: "fixed", printSpec: stampSpec },
        { options: { size: "m", ink: "blue" } },
      ),
    ).toEqual({ widthMm: 47, heightMm: 18, bleedMm: 0, safeMarginMm: 1 });
  });

  it("falls back to the product-wide print area", () => {
    expect(
      resolvePrintArea({ pricingModel: "per_item", printSpec: bibSpec }, { options: {} }),
    ).toEqual({
      widthMm: 200,
      heightMm: 150,
      bleedMm: 3,
      safeMarginMm: 5,
    });
  });

  it("returns null when the product has no print area", () => {
    expect(
      resolvePrintArea({ pricingModel: "fixed", printSpec: stickerSpec }, { options: {} }),
    ).toBeNull();
    expect(
      resolvePrintArea({ pricingModel: "area", printSpec: stickerSpec }, { options: {} }),
    ).toBeNull();
  });

  it("rejects a safe margin that leaves nothing printable", () => {
    const tight = { ...bibSpec, safeMarginMm: 50, printArea: { widthMm: 60, heightMm: 90 } };
    expect(() =>
      resolvePrintArea({ pricingModel: "fixed", printSpec: tight }, { options: {} }),
    ).toThrow();
  });
});

describe("design link", () => {
  it("round-trips a configuration through the URL", () => {
    const search = toDesignSearch({
      widthMm: 50,
      heightMm: 80,
      options: { material: "vinyl", finish: "gloss" },
    });
    expect(search).toBe("w=50&h=80&o.material=vinyl&o.finish=gloss");
    expect(fromDesignSearch(Object.fromEntries(new URLSearchParams(search)))).toEqual({
      widthMm: 50,
      heightMm: 80,
      options: { material: "vinyl", finish: "gloss" },
    });
  });

  it("drops malformed values instead of trusting them", () => {
    expect(
      fromDesignSearch({
        w: "-5",
        h: "abc",
        "o.size": "<script>",
        "o.ink": ["red", "blue"],
        x: "1",
      }),
    ).toEqual({
      widthMm: null,
      heightMm: null,
      options: { ink: "red" },
    });
  });
});

describe("printSpecSchema", () => {
  it("defaults the safe margin for older rows", () => {
    expect(printSpecSchema.parse({ bleedMm: 0, dpi: 300, outputs: ["png"] }).safeMarginMm).toBe(3);
  });
});
