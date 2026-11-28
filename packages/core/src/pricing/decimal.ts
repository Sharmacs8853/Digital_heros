/**
 * Exact decimal arithmetic for pricing, using BigInt rationals (no floats, no library).
 *
 * DB rates are `numeric` with up to 6 decimals (major units, e.g. ₹0.800000 per cm²).
 * We scale them to integers, keep every intermediate value as an exact fraction,
 * and round half-up exactly ONCE when converting to minor units.
 */

import { PricingDataError } from "./errors";

/** A decimal as PostgREST returns it (number) or as written by hand (string). */
export type DecimalInput = string | number;

/** Exact non-negative fraction num / den. */
export type Rational = Readonly<{ num: bigint; den: bigint }>;

const DECIMAL_PATTERN = /^(\d+)(?:\.(\d+))?$/;

/** 10^n as a bigint. */
export const pow10 = (n: number): bigint => BigInt(10) ** BigInt(n);

/**
 * Parse a non-negative decimal into an integer scaled by 10^scale.
 * toScaled("0.8", 6) === 800000n. Rejects negatives, NaN, exponents and
 * values with more precision than `scale` (which would be silently lost).
 */
export function toScaled(value: DecimalInput, scale: number, label: string): bigint {
  let text: string;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) {
      throw new PricingDataError(`${label} must be a non-negative finite number, got ${value}`);
    }
    // DB values have ≤ `scale` decimals, so toFixed recovers them exactly.
    text = value.toFixed(scale);
  } else {
    text = value.trim();
  }

  const match = DECIMAL_PATTERN.exec(text);
  if (!match) throw new PricingDataError(`${label} is not a valid decimal: "${text}"`);

  const whole = match[1] ?? "0";
  const fraction = match[2] ?? "";
  if (fraction.length > scale && /[^0]/.test(fraction.slice(scale))) {
    throw new PricingDataError(`${label} has more than ${scale} decimal places: "${text}"`);
  }
  const padded = fraction.padEnd(scale, "0").slice(0, scale);
  return BigInt(whole) * pow10(scale) + BigInt(padded === "" ? "0" : padded);
}

export const rational = (num: bigint, den: bigint): Rational => {
  if (den <= BigInt(0)) throw new PricingDataError("denominator must be positive");
  return { num, den };
};

export const multiply = (a: Rational, b: Rational): Rational =>
  rational(a.num * b.num, a.den * b.den);

export const add = (a: Rational, b: Rational): Rational =>
  rational(a.num * b.den + b.num * a.den, a.den * b.den);

export const max = (a: Rational, b: Rational): Rational => (a.num * b.den >= b.num * a.den ? a : b);

/** Round a non-negative fraction half-up to an integer, as a safe JS number. */
export function roundHalfUp(value: Rational, label = "amount"): number {
  if (value.num < BigInt(0)) throw new PricingDataError(`${label} must not be negative`);
  const two = BigInt(2);
  const rounded = (two * value.num + value.den) / (two * value.den);
  const result = Number(rounded);
  if (!Number.isSafeInteger(result)) {
    throw new PricingDataError(`${label} is too large to represent safely`);
  }
  return result;
}
