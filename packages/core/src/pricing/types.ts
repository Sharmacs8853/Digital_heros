import type { PrintSpec } from "../design/print-spec";
import type { CurrencyCode } from "../money/money";
import type { DecimalInput } from "./decimal";
import type { QtyRules, SizeRules } from "./schemas";

export type PricingModel = "area" | "fixed" | "per_item";

export type PricedOptionValue = Readonly<{
  code: string;
  label: string;
  /** Added per unit after multipliers, in major units (₹2.00 → 2 or "2.00"). Max 6 decimals. */
  priceAdder: DecimalInput;
  /** Multiplies the base unit price (1.15 = +15 %). Max 4 decimals. */
  priceMultiplier: DecimalInput;
  isDefault: boolean;
  isActive: boolean;
}>;

export type PricedOptionGroup = Readonly<{
  code: string;
  label: string;
  isRequired: boolean;
  values: readonly PricedOptionValue[];
}>;

export type VolumeTier = Readonly<{ minQty: number; discountBps: number }>;

/** Everything the engine needs about one product. Built by the server from the DB. */
export type PricedProduct = Readonly<{
  id: string;
  pricingModel: PricingModel;
  currency: CurrencyCode;
  /** 'area': per cm²; 'fixed' / 'per_item': per unit. Major units, max 6 decimals. */
  baseRate: DecimalInput;
  /** Floor for the area-based unit price before options (minor units). */
  minUnitMinor: number;
  /** Charged once per order line (minor units). */
  setupFeeMinor: number;
  /** Required for 'area' products, null otherwise. */
  sizeRules: SizeRules | null;
  qtyRules: QtyRules;
  optionGroups: readonly PricedOptionGroup[];
  volumeTiers: readonly VolumeTier[];
  tax: Readonly<{ label: string; rateBps: number }>;
  pricingVersion: number;
}>;

export type OptionInputType = "select" | "radio" | "swatch" | "toggle";

/**
 * A product as the configurator UI (web or mobile) receives it: everything the engine
 * needs to price it locally, plus display data. Extends PricedProduct, so it can be
 * passed straight to calculatePrice.
 */
export type ConfigurableOptionGroup = PricedOptionGroup & Readonly<{ inputType: OptionInputType }>;

export type ConfigurableProduct = Omit<PricedProduct, "optionGroups"> &
  Readonly<{
    slug: string;
    name: string;
    summary: string | null;
    divisionName: string;
    optionGroups: readonly ConfigurableOptionGroup[];
    /** Production settings and the designer's canvas source (bleed, DPI, print areas). */
    printSpec: PrintSpec;
  }>;

/** What the customer chose. Sent by the browser/mobile app; never trusted without validation. */
export type ProductConfig = Readonly<{
  widthMm?: number | null;
  heightMm?: number | null;
  quantity: number;
  /** { material: "vinyl", finish: "gloss" }. Omitted groups fall back to their default value. */
  options?: Readonly<Record<string, string>>;
}>;

export type OptionSelection = Readonly<{
  group: string;
  groupLabel: string;
  value: string;
  valueLabel: string;
}>;

/** All amounts are integer minor units (paise). Stored as the quote/order snapshot. */
export type PriceBreakdown = Readonly<{
  currency: CurrencyCode;
  quantity: number;
  selections: readonly OptionSelection[];
  unitNet: number;
  subtotalNet: number;
  discount: Readonly<{ minQty: number; bps: number; amount: number }> | null;
  setupFee: number;
  net: number;
  tax: Readonly<{ label: string; bps: number; amount: number }>;
  total: number;
  /** total ÷ quantity, rounded half-up. For display only. */
  unitGross: number;
  /** The next cheaper volume tier, to nudge "order N and pay less" (price-cliff rule). */
  nextTier: Readonly<{ minQty: number; unitGross: number; savingsBps: number }> | null;
  pricingVersion: number;
}>;
