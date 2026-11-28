/**
 * Money primitives.
 *
 * Rules (see docs/ENGINEERING_PLAN.md §3.2):
 * - Amounts are always INTEGER minor units (paise, pence, cents). Never floats.
 * - Percentages are basis points (bps): 10_000 bps = 100 %, 1_800 bps = 18 %.
 * - Rounding is half-up, and only happens where a function says it does.
 */

export const SUPPORTED_CURRENCIES = ["INR", "GBP", "EUR", "USD", "AUD", "NZD"] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

/** Narrow an untrusted string (e.g. a DB column) to a supported currency. */
export function isCurrencyCode(value: string): value is CurrencyCode {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(value);
}

export type Money = Readonly<{
  /** Integer amount in minor units, e.g. 551650 = ₹5,516.50 */
  amount: number;
  currency: CurrencyCode;
}>;

const BPS_DENOMINATOR = 10_000;

export class MoneyError extends Error {
  override name = "MoneyError";
}

function assertMinorUnits(amount: number, label = "amount"): void {
  if (!Number.isSafeInteger(amount)) {
    throw new MoneyError(`${label} must be a safe integer in minor units, got ${amount}`);
  }
}

function assertBps(bps: number): void {
  if (!Number.isInteger(bps) || bps < 0 || bps > BPS_DENOMINATOR) {
    throw new MoneyError(`bps must be an integer between 0 and ${BPS_DENOMINATOR}, got ${bps}`);
  }
}

export function money(amount: number, currency: CurrencyCode): Money {
  assertMinorUnits(amount);
  return Object.freeze({ amount, currency });
}

/**
 * Integer division rounded half-up (away from zero for .5), exact for safe integers.
 * Avoids float error: 841.5 → 842, -841.5 → -842.
 */
export function divideRoundHalfUp(numerator: number, denominator: number): number {
  assertMinorUnits(numerator, "numerator");
  if (!Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new MoneyError(`denominator must be a positive safe integer, got ${denominator}`);
  }
  const sign = numerator < 0 ? -1 : 1;
  const abs = Math.abs(numerator);
  const quotient = Math.floor(abs / denominator);
  const remainder = abs - quotient * denominator;
  const rounded = remainder * 2 >= denominator ? quotient + 1 : quotient;
  return sign * rounded;
}

/**
 * Returns `amount × bps / 10_000`, rounded half-up to a whole minor unit.
 * Used for discounts and tax: percentOf(467500, 1800) === 84150.
 */
export function percentOf(amount: number, bps: number): number {
  assertMinorUnits(amount);
  assertBps(bps);
  const product = amount * bps;
  assertMinorUnits(product, "amount × bps (overflow)");
  return divideRoundHalfUp(product, BPS_DENOMINATOR);
}

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new MoneyError(`Currency mismatch: ${a.currency} vs ${b.currency}`);
  }
  return money(a.amount + b.amount, a.currency);
}

/** Number of minor-unit digits for a currency (INR → 2, JPY → 0). */
export function minorUnitDigits(currency: CurrencyCode): number {
  return (
    new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}

/** Display formatting only — never feed the result back into calculations. */
export function formatMoney(value: Money, locale = "en-IN"): string {
  const digits = minorUnitDigits(value.currency);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: value.currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value.amount / 10 ** digits);
}
