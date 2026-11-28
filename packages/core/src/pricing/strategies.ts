import { minorUnitDigits } from "../money/money";
import { max, pow10, rational, toScaled, type Rational } from "./decimal";
import { PricingDataError } from "./errors";
import type { PricedProduct, PricingModel } from "./types";

/**
 * Strategy pattern: each pricing model only answers "what is the BASE unit price,
 * before options?" as an exact fraction of minor units. Options, volume discounts,
 * setup fee and tax are shared by every model (see engine.ts).
 *
 * A new division with a new way of pricing = one new entry here, nothing else changes.
 */

export type StrategyInput = Readonly<{
  product: PricedProduct;
  widthMm: number | null;
  heightMm: number | null;
}>;

export type PricingStrategy = (input: StrategyInput) => Rational;

/** Rates are stored with 6 decimals in the DB. */
export const RATE_SCALE = 6;

const MM2_PER_CM2 = BigInt(100);

/** Base rate (major units) → exact minor units. ₹0.80 → 80/1 paise. */
function rateInMinor(product: PricedProduct): Rational {
  const rate = toScaled(product.baseRate, RATE_SCALE, "baseRate");
  return rational(rate * pow10(minorUnitDigits(product.currency)), pow10(RATE_SCALE));
}

/** Area products (stickers, MTB boards, laser-cut): rate per cm², with a per-unit floor. */
const area: PricingStrategy = ({ product, widthMm, heightMm }) => {
  if (widthMm === null || heightMm === null) {
    throw new PricingDataError("area pricing needs a validated width and height");
  }
  const perCm2 = rateInMinor(product);
  const areaPrice = rational(perCm2.num * BigInt(widthMm * heightMm), perCm2.den * MM2_PER_CM2);
  return max(areaPrice, rational(BigInt(product.minUnitMinor), BigInt(1)));
};

/** Fixed-size products (stamps, trophies): one price per unit. */
const fixed: PricingStrategy = ({ product }) => rateInMinor(product);

/**
 * Per-item products (race bibs): one price per unit. Differs from `fixed` in the
 * business sense (variable data, setup fee per line); the setup fee itself is data.
 */
const perItem: PricingStrategy = ({ product }) => rateInMinor(product);

export const strategies: Readonly<Record<PricingModel, PricingStrategy>> = {
  area,
  fixed,
  per_item: perItem,
};
