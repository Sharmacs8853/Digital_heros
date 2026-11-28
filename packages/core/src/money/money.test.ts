import { describe, expect, it } from "vitest";
import {
  addMoney,
  divideRoundHalfUp,
  formatMoney,
  isCurrencyCode,
  money,
  MoneyError,
  percentOf,
} from "./money";

describe("isCurrencyCode", () => {
  it("accepts supported codes and rejects anything else", () => {
    expect(isCurrencyCode("INR")).toBe(true);
    expect(isCurrencyCode("inr")).toBe(false);
    expect(isCurrencyCode("JPY")).toBe(false);
  });
});

describe("divideRoundHalfUp", () => {
  it.each([
    [10, 4, 3], // 2.5 → 3
    [9, 4, 2], // 2.25 → 2
    [11, 4, 3], // 2.75 → 3
    [-10, 4, -3], // symmetric for negatives
    [0, 7, 0],
  ])("%i / %i = %i", (n, d, expected) => {
    expect(divideRoundHalfUp(n, d)).toBe(expected);
  });

  it("rejects a non-positive denominator", () => {
    expect(() => divideRoundHalfUp(1, 0)).toThrow(MoneyError);
  });
});

describe("percentOf", () => {
  it("matches the worked example in ENGINEERING_PLAN §3.2", () => {
    // 15 % discount on ₹5,500.00 and 18 % tax on ₹4,675.00
    expect(percentOf(550_000, 1_500)).toBe(82_500);
    expect(percentOf(467_500, 1_800)).toBe(84_150);
  });

  it("rounds half-up at the paisa", () => {
    // 0.5 paise → 1 paisa
    expect(percentOf(5, 1_000)).toBe(1);
    // 0.45 paise → 0
    expect(percentOf(3, 1_500)).toBe(0);
  });

  it.each([-1, 10_001, 12.5])("rejects invalid bps %s", (bps) => {
    expect(() => percentOf(100, bps)).toThrow(MoneyError);
  });

  it("rejects float amounts", () => {
    expect(() => percentOf(10.5, 100)).toThrow(MoneyError);
  });
});

describe("Money", () => {
  it("adds same-currency values", () => {
    expect(addMoney(money(100, "INR"), money(250, "INR"))).toEqual({
      amount: 350,
      currency: "INR",
    });
  });

  it("refuses to add different currencies", () => {
    expect(() => addMoney(money(1, "INR"), money(1, "GBP"))).toThrow(MoneyError);
  });

  it("formats INR for display", () => {
    expect(formatMoney(money(551_650, "INR"))).toBe("₹5,516.50");
  });
});
