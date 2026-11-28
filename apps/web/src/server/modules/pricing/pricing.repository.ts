import "server-only";
import {
  isCurrencyCode,
  PricingDataError,
  printSpecSchema,
  qtyRulesSchema,
  sizeRulesSchema,
  type ConfigurableProduct,
  type OptionInputType,
} from "@dh/core";
import type { Db } from "@/server/shared/db";

/** The database could not be reached or returned an error (→ 503). */
export class PricingUnavailableError extends Error {
  override name = "PricingUnavailableError";
}

const PRODUCT_COLUMNS = `
  id, slug, name, summary, pricing_model, currency, base_rate, min_unit_minor, setup_fee_minor,
  size_rules, qty_rules, print_spec, pricing_version,
  divisions ( name ),
  tax_rates ( label, rate_bps ),
  option_groups ( code, label, input_type, is_required, sort_order,
    option_values ( code, label, price_adder, price_multiplier, is_default, is_active, sort_order ) ),
  volume_tiers ( min_qty, discount_bps )
`;

const INPUT_TYPES: readonly string[] = ["select", "radio", "swatch", "toggle"];
const isInputType = (value: string): value is OptionInputType => INPUT_TYPES.includes(value);

const bySortOrder = (a: { sort_order: number }, b: { sort_order: number }) =>
  a.sort_order - b.sort_order;

/**
 * Loads one ACTIVE product with everything needed to price and display it, or null.
 * Call with an RLS-respecting client so hidden products and retired options stay hidden.
 * Bad pricing data (malformed jsonb, unknown currency) throws PricingDataError
 * instead of producing a wrong price.
 */
export async function findProductBySlug(db: Db, slug: string): Promise<ConfigurableProduct | null> {
  const { data, error } = await db
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    throw new PricingUnavailableError(`Failed to load product ${slug}: ${error.message}`, {
      cause: error,
    });
  }
  if (!data) return null;

  if (!isCurrencyCode(data.currency)) {
    throw new PricingDataError(`Product ${slug} has unsupported currency "${data.currency}"`);
  }
  if (!data.tax_rates) throw new PricingDataError(`Product ${slug} has no tax rate`);

  const qtyRules = qtyRulesSchema.safeParse(data.qty_rules);
  if (!qtyRules.success) throw new PricingDataError(`Product ${slug} has invalid qty_rules`);

  let sizeRules = null;
  if (data.pricing_model === "area") {
    const parsed = sizeRulesSchema.safeParse(data.size_rules);
    if (!parsed.success) throw new PricingDataError(`Product ${slug} has invalid size_rules`);
    sizeRules = parsed.data;
  }

  const printSpec = printSpecSchema.safeParse(data.print_spec);
  if (!printSpec.success) throw new PricingDataError(`Product ${slug} has invalid print_spec`);

  return {
    printSpec: printSpec.data,
    id: data.id,
    slug: data.slug,
    name: data.name,
    summary: data.summary,
    divisionName: data.divisions?.name ?? "",
    pricingModel: data.pricing_model,
    currency: data.currency,
    baseRate: data.base_rate,
    minUnitMinor: data.min_unit_minor,
    setupFeeMinor: data.setup_fee_minor,
    sizeRules,
    qtyRules: qtyRules.data,
    optionGroups: [...data.option_groups].sort(bySortOrder).map((group) => {
      if (!isInputType(group.input_type)) {
        throw new PricingDataError(`Option group ${group.code} has unknown input type`);
      }
      return {
        code: group.code,
        label: group.label,
        inputType: group.input_type,
        isRequired: group.is_required,
        values: [...group.option_values].sort(bySortOrder).map((value) => ({
          code: value.code,
          label: value.label,
          priceAdder: value.price_adder,
          priceMultiplier: value.price_multiplier,
          isDefault: value.is_default,
          isActive: value.is_active,
        })),
      };
    }),
    volumeTiers: data.volume_tiers.map((tier) => ({
      minQty: tier.min_qty,
      discountBps: tier.discount_bps,
    })),
    tax: { label: data.tax_rates.label, rateBps: data.tax_rates.rate_bps },
    pricingVersion: data.pricing_version,
  };
}
