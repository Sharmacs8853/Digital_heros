import { divideRoundHalfUp, minorUnitDigits, percentOf } from "../money/money";
import { add, multiply, pow10, rational, roundHalfUp, toScaled } from "./decimal";
import { InvalidConfigurationError, PricingDataError, type ConfigIssue } from "./errors";
import { RATE_SCALE, strategies } from "./strategies";
import type {
  OptionSelection,
  PriceBreakdown,
  PricedOptionValue,
  PricedProduct,
  ProductConfig,
  VolumeTier,
} from "./types";

/**
 * The pricing engine. Pure and deterministic: the browser runs it for an instant
 * price and the server runs the SAME function for the authoritative one.
 *
 *   unitNet     = round( strategyBase × Π multipliers + Σ adders )      ← only rounding of the unit
 *   subtotalNet = unitNet × quantity
 *   discount    = subtotalNet × tierBps            (half-up)
 *   net         = subtotalNet − discount + setupFee
 *   tax         = net × taxBps                     (half-up)
 *   total       = net + tax                        ← what the customer pays
 */
export function calculatePrice(product: PricedProduct, config: ProductConfig): PriceBreakdown {
  const { widthMm, heightMm, selections, chosenValues } = validateConfig(product, config);
  const unitNet = unitNetMinor(product, widthMm, heightMm, chosenValues);
  const line = priceLine(product, unitNet, config.quantity);

  return {
    currency: product.currency,
    quantity: config.quantity,
    selections,
    unitNet,
    subtotalNet: line.subtotalNet,
    discount: line.tier
      ? { minQty: line.tier.minQty, bps: line.tier.discountBps, amount: line.discount }
      : null,
    setupFee: product.setupFeeMinor,
    net: line.net,
    tax: { label: product.tax.label, bps: product.tax.rateBps, amount: line.tax },
    total: line.total,
    unitGross: line.unitGross,
    nextTier: findNextTier(product, unitNet, config.quantity, line.unitGross),
    pricingVersion: product.pricingVersion,
  };
}

// ---------------------------------------------------------------------------
// Validation — collects every issue so the UI can show them all at once.
// ---------------------------------------------------------------------------

type ValidConfig = {
  widthMm: number | null;
  heightMm: number | null;
  selections: OptionSelection[];
  chosenValues: PricedOptionValue[];
};

function validateConfig(product: PricedProduct, config: ProductConfig): ValidConfig {
  const issues: ConfigIssue[] = [];

  // Quantity
  const { min, max, step } = product.qtyRules;
  const qty = config.quantity;
  if (!Number.isSafeInteger(qty) || qty < min || qty > max) {
    issues.push({ field: "quantity", message: `Enter a quantity from ${min} to ${max}` });
  } else if ((qty - min) % step !== 0) {
    issues.push({ field: "quantity", message: `Quantity must go up in steps of ${step}` });
  }

  // Size (area products only; ignored for fixed-size products)
  let widthMm: number | null = null;
  let heightMm: number | null = null;
  if (product.pricingModel === "area") {
    const rules = product.sizeRules;
    if (!rules)
      throw new PricingDataError(`Product ${product.id} is area-priced but has no size rules`);
    widthMm = checkDimension(
      issues,
      "widthMm",
      "Width",
      config.widthMm,
      rules.minWidthMm,
      rules.maxWidthMm,
      rules.stepMm,
    );
    heightMm = checkDimension(
      issues,
      "heightMm",
      "Height",
      config.heightMm,
      rules.minHeightMm,
      rules.maxHeightMm,
      rules.stepMm,
    );
  }

  // Options
  const requested = config.options ?? {};
  const knownGroups = new Set(product.optionGroups.map((g) => g.code));
  for (const code of Object.keys(requested)) {
    if (!knownGroups.has(code))
      issues.push({ field: `options.${code}`, message: "Unknown option" });
  }

  const selections: OptionSelection[] = [];
  const chosenValues: PricedOptionValue[] = [];
  for (const group of product.optionGroups) {
    const field = `options.${group.code}`;
    const requestedCode = requested[group.code];
    const value =
      requestedCode === undefined
        ? group.values.find((v) => v.isDefault && v.isActive)
        : group.values.find((v) => v.code === requestedCode && v.isActive);

    if (!value) {
      if (requestedCode !== undefined) {
        issues.push({ field, message: `${group.label} "${requestedCode}" is not available` });
      } else if (group.isRequired) {
        issues.push({ field, message: `Choose a ${group.label.toLowerCase()}` });
      }
      continue;
    }
    chosenValues.push(value);
    selections.push({
      group: group.code,
      groupLabel: group.label,
      value: value.code,
      valueLabel: value.label,
    });
  }

  if (issues.length > 0) throw new InvalidConfigurationError(issues);
  return { widthMm, heightMm, selections, chosenValues };
}

function checkDimension(
  issues: ConfigIssue[],
  field: string,
  label: string,
  value: number | null | undefined,
  min: number,
  max: number,
  step: number,
): number | null {
  if (value === null || value === undefined) {
    issues.push({ field, message: `Enter a ${label.toLowerCase()} in mm` });
    return null;
  }
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    issues.push({ field, message: `${label} must be ${min}–${max} mm` });
    return null;
  }
  if ((value - min) % step !== 0) {
    issues.push({ field, message: `${label} must go up in steps of ${step} mm` });
    return null;
  }
  return value;
}

// ---------------------------------------------------------------------------
// Calculation
// ---------------------------------------------------------------------------

const MULTIPLIER_SCALE = 4; // numeric(6, 4) in the DB

function unitNetMinor(
  product: PricedProduct,
  widthMm: number | null,
  heightMm: number | null,
  chosen: readonly PricedOptionValue[],
): number {
  let unit = strategies[product.pricingModel]({ product, widthMm, heightMm });

  for (const value of chosen) {
    const factor = toScaled(value.priceMultiplier, MULTIPLIER_SCALE, `multiplier ${value.code}`);
    if (factor === BigInt(0)) throw new PricingDataError(`multiplier ${value.code} must be > 0`);
    unit = multiply(unit, rational(factor, pow10(MULTIPLIER_SCALE)));
  }

  const minorFactor = pow10(minorUnitDigits(product.currency));
  for (const value of chosen) {
    const adder = toScaled(value.priceAdder, RATE_SCALE, `adder ${value.code}`);
    unit = add(unit, rational(adder * minorFactor, pow10(RATE_SCALE)));
  }

  return roundHalfUp(unit, "unit price");
}

type Line = {
  subtotalNet: number;
  tier: VolumeTier | null;
  discount: number;
  net: number;
  tax: number;
  total: number;
  unitGross: number;
};

function priceLine(product: PricedProduct, unitNet: number, quantity: number): Line {
  const subtotalNet = unitNet * quantity;
  if (!Number.isSafeInteger(subtotalNet)) throw new PricingDataError("subtotal is too large");

  const tier = tierFor(product.volumeTiers, quantity);
  const discount = tier ? percentOf(subtotalNet, tier.discountBps) : 0;
  const net = subtotalNet - discount + product.setupFeeMinor;
  const tax = percentOf(net, product.tax.rateBps);
  const total = net + tax;

  return {
    subtotalNet,
    tier,
    discount,
    net,
    tax,
    total,
    unitGross: divideRoundHalfUp(total, quantity),
  };
}

/** Highest tier whose minQty ≤ quantity. */
function tierFor(tiers: readonly VolumeTier[], quantity: number): VolumeTier | null {
  let best: VolumeTier | null = null;
  for (const tier of tiers) {
    if (tier.minQty <= quantity && (!best || tier.minQty > best.minQty)) best = tier;
  }
  return best;
}

/**
 * Price-cliff rule (ADR-006): 99 units can cost more than 100 after a discount.
 * Returns the next tier's per-unit price when ordering at that tier is cheaper per unit.
 */
function findNextTier(
  product: PricedProduct,
  unitNet: number,
  quantity: number,
  currentUnitGross: number,
): PriceBreakdown["nextTier"] {
  const next = [...product.volumeTiers]
    .filter((t) => t.minQty > quantity)
    .sort((a, b) => a.minQty - b.minQty)[0];
  if (!next || currentUnitGross === 0) return null;

  // Smallest orderable quantity that reaches the tier (respects qty step and max).
  const { min, max, step } = product.qtyRules;
  const reachQty = min + Math.ceil(Math.max(0, next.minQty - min) / step) * step;
  if (reachQty > max) return null;

  const { unitGross } = priceLine(product, unitNet, reachQty);
  if (unitGross >= currentUnitGross) return null;

  return {
    minQty: reachQty,
    unitGross,
    savingsBps: divideRoundHalfUp((currentUnitGross - unitGross) * 10_000, currentUnitGross),
  };
}
