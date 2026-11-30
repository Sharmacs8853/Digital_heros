import { describe, expect, it } from "vitest";
import { addToCartSchema, sumBreakdowns } from "./cart";
import { PricingDataError } from "./errors";
import type { PriceBreakdown } from "./types";

const line = (overrides: Partial<PriceBreakdown> = {}): PriceBreakdown => ({
  currency: "INR",
  quantity: 250,
  selections: [],
  unitNet: 2200,
  subtotalNet: 550_000,
  discount: { minQty: 250, bps: 1500, amount: 82_500 },
  setupFee: 0,
  net: 467_500,
  tax: { label: "GST", bps: 1800, amount: 84_150 },
  total: 551_650,
  unitGross: 2207,
  nextTier: null,
  pricingVersion: 1,
  ...overrides,
});

describe("sumBreakdowns", () => {
  it("returns null for an empty cart", () => {
    expect(sumBreakdowns([])).toBeNull();
  });

  it("adds lines exactly as priced (sticker ₹5,516.50 + race bibs ₹961.70)", () => {
    const bibs = line({
      subtotalNet: 31_500,
      discount: null,
      setupFee: 50_000,
      net: 81_500,
      tax: { label: "GST", bps: 1800, amount: 14_670 },
      total: 96_170,
    });
    expect(sumBreakdowns([line(), bibs])).toEqual({
      currency: "INR",
      subtotalNet: 581_500,
      discount: 82_500,
      setupFees: 50_000,
      net: 549_000,
      tax: 98_820,
      total: 647_820,
    });
  });

  it("refuses to add different currencies", () => {
    expect(() => sumBreakdowns([line(), line({ currency: "GBP" })])).toThrow(PricingDataError);
  });
});

describe("addToCartSchema", () => {
  it.each([0, 1.5, -3])("rejects quantity %s", (quantity) => {
    expect(
      addToCartSchema.safeParse({ designId: "3f0c1a6e-1d2b-4c3d-8e9f-0a1b2c3d4e5f", quantity })
        .success,
    ).toBe(false);
  });

  it("rejects a malformed design id", () => {
    expect(addToCartSchema.safeParse({ designId: "../x", quantity: 1 }).success).toBe(false);
  });
});
