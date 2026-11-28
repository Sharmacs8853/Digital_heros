import "server-only";
import { isCurrencyCode, money, type Enums, type Money } from "@dh/core";
import type { Db } from "@/server/shared/db";

/** Domain shape returned to callers — no Supabase types leak out of the repository. */
export type CatalogProduct = {
  slug: string;
  name: string;
  summary: string | null;
  pricingModel: Enums<"pricing_model">;
};

export type CatalogDivision = {
  slug: string;
  name: string;
  tagline: string | null;
  products: CatalogProduct[];
};

export class CatalogUnavailableError extends Error {
  override name = "CatalogUnavailableError";
}

/**
 * Active divisions in display order, each with its active products.
 * RLS already hides inactive rows from visitors; the filters keep intent explicit.
 */
export async function listDivisionsWithProducts(db: Db): Promise<CatalogDivision[]> {
  const { data, error } = await db
    .from("divisions")
    .select(
      "slug, name, tagline, sort_order, products ( slug, name, summary, pricing_model, is_active )",
    )
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new CatalogUnavailableError(`Failed to load catalogue: ${error.message}`, {
      cause: error,
    });
  }

  return data.map((division) => ({
    slug: division.slug,
    name: division.name,
    tagline: division.tagline,
    products: division.products
      .filter((product) => product.is_active)
      .map((product) => ({
        slug: product.slug,
        name: product.name,
        summary: product.summary,
        pricingModel: product.pricing_model,
      })),
  }));
}

export type AdminCatalogProduct = {
  id: string;
  slug: string;
  name: string;
  divisionName: string;
  pricingModel: Enums<"pricing_model">;
  minUnitPrice: Money;
  setupFee: Money;
  pricingVersion: number;
  isActive: boolean;
};

/**
 * Every product, active or not, for the admin catalogue table.
 * Must be called with the signed-in user's client: RLS shows inactive rows only to admins.
 */
export async function listProductsForAdmin(db: Db): Promise<AdminCatalogProduct[]> {
  const { data, error } = await db
    .from("products")
    .select(
      "id, slug, name, pricing_model, currency, min_unit_minor, setup_fee_minor, pricing_version, is_active, divisions ( name, sort_order )",
    )
    .order("name", { ascending: true });

  if (error) {
    throw new CatalogUnavailableError(`Failed to load admin catalogue: ${error.message}`, {
      cause: error,
    });
  }

  // Group by division display order (same order as the homepage), then by name.
  const divisionOrder = (row: (typeof data)[number]) =>
    row.divisions?.sort_order ?? Number.MAX_SAFE_INTEGER;
  const rows = [...data].sort(
    (a, b) => divisionOrder(a) - divisionOrder(b) || a.name.localeCompare(b.name),
  );

  return rows.map((product): AdminCatalogProduct => {
    const { currency } = product;
    if (!isCurrencyCode(currency)) {
      throw new CatalogUnavailableError(`Unsupported currency "${currency}" on ${product.slug}`);
    }
    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      divisionName: product.divisions?.name ?? "—",
      pricingModel: product.pricing_model,
      minUnitPrice: money(product.min_unit_minor, currency),
      setupFee: money(product.setup_fee_minor, currency),
      pricingVersion: product.pricing_version,
      isActive: product.is_active,
    };
  });
}
