import { describe, expect, it } from "vitest";
import { calculatePrice } from "./engine";
import { InvalidConfigurationError, PricingDataError } from "./errors";
import { qtyRulesSchema, sizeRulesSchema } from "./schemas";
import type { PricedOptionGroup, PricedProduct, ProductConfig } from "./types";

// Fixtures mirror supabase/seed.sql so these numbers match what the app will show.
const GST = { label: "GST", rateBps: 1800 };

const value = (
  code: string,
  adder: number | string,
  multiplier: number | string,
  isDefault = false,
) => ({
  code,
  label: code,
  priceAdder: adder,
  priceMultiplier: multiplier,
  isDefault,
  isActive: true,
});

const group = (
  code: string,
  values: PricedOptionGroup["values"],
  isRequired = true,
): PricedOptionGroup => ({
  code,
  label: code[0]!.toUpperCase() + code.slice(1),
  isRequired,
  values,
});

const stickers: PricedProduct = {
  id: "custom-stickers",
  pricingModel: "area",
  currency: "INR",
  baseRate: 0.8,
  minUnitMinor: 500,
  setupFeeMinor: 0,
  sizeRules: { minWidthMm: 20, maxWidthMm: 500, minHeightMm: 20, maxHeightMm: 500, stepMm: 1 },
  qtyRules: { min: 10, max: 100_000, step: 1 },
  optionGroups: [
    group("material", [
      value("vinyl", 0, 1, true),
      value("clear", 0, 1.15),
      value("holographic", 0, 1.4),
    ]),
    group("finish", [value("gloss", 2, 1, true), value("matte", 2, 1), value("none", 0, 1)]),
  ],
  volumeTiers: [
    { minQty: 100, discountBps: 1000 },
    { minQty: 250, discountBps: 1500 },
    { minQty: 500, discountBps: 2000 },
  ],
  tax: GST,
  pricingVersion: 3,
};

const raceBibs: PricedProduct = {
  ...stickers,
  id: "race-bibs",
  pricingModel: "per_item",
  baseRate: 18,
  minUnitMinor: 0,
  setupFeeMinor: 50_000,
  sizeRules: null,
  qtyRules: { min: 25, max: 50_000, step: 1 },
  optionGroups: [group("material", [value("tyvek", 0, 1, true), value("paper", 0, 0.7)])],
  volumeTiers: [
    { minQty: 100, discountBps: 1000 },
    { minQty: 500, discountBps: 2000 },
    { minQty: 1000, discountBps: 2500 },
  ],
};

const stamp: PricedProduct = {
  ...stickers,
  id: "self-inking-stamp",
  pricingModel: "fixed",
  baseRate: 450,
  minUnitMinor: 0,
  sizeRules: null,
  qtyRules: { min: 1, max: 500, step: 1 },
  optionGroups: [
    group("size", [value("s", 0, 1, true), value("m", 0, 1.3), value("l", 0, 1.6)]),
    group("ink", [value("black", 0, 1, true), value("blue", 0, 1)]),
  ],
  volumeTiers: [
    { minQty: 10, discountBps: 500 },
    { minQty: 50, discountBps: 1000 },
  ],
};

const trophy: PricedProduct = {
  ...stamp,
  id: "acrylic-trophy",
  baseRate: "1200.000000", // PostgREST may also send numerics as strings
  optionGroups: [
    group("finish", [value("clear", 0, 1, true), value("frosted", 0, "1.1000")]),
    group("engraving", [value("logo", 0, 1, true), value("logo-text", "150.00", 1)]),
  ],
};

const sticker = (config: Partial<ProductConfig> = {}): ProductConfig => ({
  widthMm: 50,
  heightMm: 50,
  quantity: 250,
  options: { material: "vinyl", finish: "gloss" },
  ...config,
});

function issuesOf(fn: () => unknown) {
  try {
    fn();
  } catch (error) {
    if (error instanceof InvalidConfigurationError) return error.issues;
    throw error;
  }
  throw new Error("expected InvalidConfigurationError");
}

describe("calculatePrice — worked example (ENGINEERING_PLAN §3.2)", () => {
  it("50×50 mm vinyl sticker, gloss, qty 250 → ₹5,516.50", () => {
    expect(calculatePrice(stickers, sticker())).toEqual({
      currency: "INR",
      quantity: 250,
      selections: [
        { group: "material", groupLabel: "Material", value: "vinyl", valueLabel: "vinyl" },
        { group: "finish", groupLabel: "Finish", value: "gloss", valueLabel: "gloss" },
      ],
      unitNet: 2200, // 25 cm² × ₹0.80 + ₹2.00
      subtotalNet: 550_000,
      discount: { minQty: 250, bps: 1500, amount: 82_500 },
      setupFee: 0,
      net: 467_500,
      tax: { label: "GST", bps: 1800, amount: 84_150 },
      total: 551_650,
      unitGross: 2207, // 551650 / 250 = 2206.6 → 2207
      nextTier: { minQty: 500, unitGross: 2077, savingsBps: 589 },
      pricingVersion: 3,
    });
  });

  it("uses each group's default value when an option is omitted", () => {
    const price = calculatePrice(stickers, sticker({ options: {} }));
    expect(price.total).toBe(551_650);
    expect(price.selections.map((s) => s.value)).toEqual(["vinyl", "gloss"]);
  });
});

describe("calculatePrice — volume tiers", () => {
  it("applies no discount below the first tier, and nudges towards it (price cliff)", () => {
    const at99 = calculatePrice(stickers, sticker({ quantity: 99 }));
    expect(at99.discount).toBeNull();
    expect(at99.total).toBe(257_004); // 2200 × 99 = 217800 + 18 % tax
    expect(at99.nextTier).toEqual({ minQty: 100, unitGross: 2336, savingsBps: 1002 });
  });

  it("applies the tier exactly at its minimum quantity", () => {
    const at100 = calculatePrice(stickers, sticker({ quantity: 100 }));
    expect(at100.discount).toEqual({ minQty: 100, bps: 1000, amount: 22_000 });
    expect(at100.total).toBe(233_640); // cheaper in total than 99 units
  });

  it("has no next tier after the last one", () => {
    expect(calculatePrice(stickers, sticker({ quantity: 500 })).nextTier).toBeNull();
  });

  it("skips a next tier that can't be ordered (above max quantity)", () => {
    const capped = {
      ...stamp,
      volumeTiers: [...stamp.volumeTiers, { minQty: 600, discountBps: 2000 }],
    };
    expect(calculatePrice(capped, { quantity: 50 }).nextTier).toBeNull();
  });

  it("rounds the next tier up to an orderable quantity step", () => {
    const stepped = { ...stamp, qtyRules: { min: 1, max: 500, step: 4 } };
    expect(calculatePrice(stepped, { quantity: 5 }).nextTier?.minQty).toBe(13); // 1, 5, 9, 13
  });
});

describe("calculatePrice — area strategy", () => {
  it("applies the minimum unit price before options (20×20 mm → ₹5 floor + ₹2 gloss)", () => {
    expect(
      calculatePrice(stickers, sticker({ widthMm: 20, heightMm: 20, quantity: 10 })).unitNet,
    ).toBe(700);
  });

  it.each([
    ["holographic", "matte", 3000], // 2000 × 1.40 + 200
    ["clear", "none", 2300], // 2000 × 1.15
  ])("multiplies material %s then adds finish %s", (material, finish, unitNet) => {
    expect(calculatePrice(stickers, sticker({ options: { material, finish } })).unitNet).toBe(
      unitNet,
    );
  });

  it("rounds the unit price once, at the end (33×33 mm: 871.2 + 200 → 1071)", () => {
    expect(calculatePrice(stickers, sticker({ widthMm: 33, heightMm: 33 })).unitNet).toBe(1071);
  });
});

describe("calculatePrice — fixed and per-item strategies", () => {
  it("prices a medium stamp: ₹450 × 1.30 = ₹585 + 18 % GST", () => {
    const price = calculatePrice(stamp, { quantity: 1, options: { size: "m" } });
    expect(price).toMatchObject({ unitNet: 58_500, net: 58_500, total: 69_030 });
  });

  it("ignores width/height for fixed-size products", () => {
    expect(calculatePrice(stamp, { quantity: 1, widthMm: 9999 }).unitNet).toBe(45_000);
  });

  it("adds option adders after multipliers (frosted trophy with text engraving)", () => {
    const price = calculatePrice(trophy, {
      quantity: 1,
      options: { finish: "frosted", engraving: "logo-text" },
    });
    expect(price.unitNet).toBe(147_000); // 1200 × 1.10 + 150
  });

  it("charges the setup fee once per line for race bibs", () => {
    const price = calculatePrice(raceBibs, { quantity: 25, options: { material: "paper" } });
    expect(price).toMatchObject({
      unitNet: 1260, // ₹18 × 0.70
      subtotalNet: 31_500,
      setupFee: 50_000,
      net: 81_500,
      tax: { label: "GST", bps: 1800, amount: 14_670 },
      total: 96_170,
      unitGross: 3847,
    });
  });
});

describe("calculatePrice — exact maths", () => {
  const tiny = (baseRate: string, adder: string): PricedProduct => ({
    ...stamp,
    baseRate,
    optionGroups: [group("extra", [value("x", adder, 1, true)])],
    volumeTiers: [],
  });

  it("rounds half-up (12.5 paise → 13)", () => {
    expect(calculatePrice(tiny("0.125", "0"), { quantity: 1 }).unitNet).toBe(13);
  });

  it("rounds only once: 0.5 + 0.5 paise = 1, not 2", () => {
    expect(calculatePrice(tiny("0.005", "0.005"), { quantity: 1 }).unitNet).toBe(1);
  });

  it("has no float error: ₹0.10 + ₹0.20 = 30 paise", () => {
    const product = {
      ...tiny("0.1", "0"),
      optionGroups: [group("a", [value("x", "0.2", 1, true)])],
    };
    expect(calculatePrice(product, { quantity: 1 }).unitNet).toBe(30);
  });
});

describe("calculatePrice — invalid configuration", () => {
  it("reports every problem at once", () => {
    const issues = issuesOf(() =>
      calculatePrice(stickers, {
        widthMm: 10,
        heightMm: null,
        quantity: 5,
        options: { material: "gold", colour: "red" },
      }),
    );
    expect(issues.map((i) => i.field).sort()).toEqual([
      "heightMm",
      "options.colour",
      "options.material",
      "quantity",
      "widthMm",
    ]);
    expect(issues.find((i) => i.field === "quantity")?.message).toBe(
      "Enter a quantity from 10 to 100000",
    );
  });

  it.each([1.5, Number.NaN, -1, 100_001])("rejects quantity %s", (quantity) => {
    expect(issuesOf(() => calculatePrice(stickers, sticker({ quantity })))[0]?.field).toBe(
      "quantity",
    );
  });

  it("enforces quantity and size steps", () => {
    const stepped = {
      ...stickers,
      qtyRules: { min: 10, max: 1000, step: 10 },
      sizeRules: { ...stickers.sizeRules!, stepMm: 5 },
    };
    const issues = issuesOf(() => calculatePrice(stepped, sticker({ quantity: 15, widthMm: 52 })));
    expect(issues).toEqual([
      { field: "quantity", message: "Quantity must go up in steps of 10" },
      { field: "widthMm", message: "Width must go up in steps of 5 mm" },
    ]);
  });

  it("rejects an inactive option value", () => {
    const retired = {
      ...stickers,
      optionGroups: stickers.optionGroups.map((g) => ({
        ...g,
        values: g.values.map((v) => (v.code === "clear" ? { ...v, isActive: false } : v)),
      })),
    };
    const issues = issuesOf(() =>
      calculatePrice(retired, sticker({ options: { material: "clear" } })),
    );
    expect(issues).toEqual([
      { field: "options.material", message: 'Material "clear" is not available' },
    ]);
  });

  it("requires a choice for a required group without a default", () => {
    const noDefault = {
      ...stamp,
      optionGroups: [group("ink", [value("black", 0, 1), value("red", 0, 1)])],
    };
    expect(issuesOf(() => calculatePrice(noDefault, { quantity: 1 }))).toEqual([
      { field: "options.ink", message: "Choose a ink" },
    ]);
  });

  it("allows an optional group to be left empty", () => {
    const optional = { ...stamp, optionGroups: [group("gift", [value("box", 50, 1)], false)] };
    expect(calculatePrice(optional, { quantity: 1 }).selections).toEqual([]);
  });
});

describe("calculatePrice — broken product data", () => {
  it.each(["abc", "-1", "1e3", "0.1234567"])("rejects base rate %j", (baseRate) => {
    expect(() => calculatePrice({ ...stamp, baseRate }, { quantity: 1 })).toThrow(PricingDataError);
  });

  it("rejects an area product without size rules", () => {
    expect(() => calculatePrice({ ...stickers, sizeRules: null }, sticker())).toThrow(
      PricingDataError,
    );
  });
});

describe("rule schemas", () => {
  it("parse the seed JSON", () => {
    expect(
      sizeRulesSchema.parse({
        minWidthMm: 20,
        maxWidthMm: 500,
        minHeightMm: 20,
        maxHeightMm: 500,
        stepMm: 1,
      }),
    ).toBeTruthy();
    expect(qtyRulesSchema.parse({ min: 10, max: 100000, step: 1 })).toEqual({
      min: 10,
      max: 100000,
      step: 1,
    });
  });

  it("reject min > max", () => {
    expect(qtyRulesSchema.safeParse({ min: 10, max: 5, step: 1 }).success).toBe(false);
  });
});
