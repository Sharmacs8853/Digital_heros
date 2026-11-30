import "server-only";
import {
  designConfigSchema,
  designDocumentSchema,
  type DesignConfig,
  type DesignDocument,
} from "@dh/core";
import type { Db } from "@/server/shared/db";

/** Storage failure for the cart (→ 503). */
export class CartUnavailableError extends Error {
  override name = "CartUnavailableError";
}

export type CartRow = {
  id: string;
  quantity: number;
  design: {
    id: string;
    name: string;
    productSlug: string | null; // null = product no longer available
    productName: string | null;
    config: DesignConfig | null;
    document: DesignDocument | null;
  };
};

const fail = (what: string, error: { message: string }) =>
  new CartUnavailableError(`Failed to ${what}: ${error.message}`, { cause: error });

/** The caller's cart (RLS: own rows only), oldest first. */
export async function listCartRows(db: Db): Promise<CartRow[]> {
  const { data, error } = await db
    .from("cart_items")
    .select("id, quantity, designs ( id, name, config, document, products ( slug, name ) )")
    .order("created_at", { ascending: true });
  if (error) throw fail("load the cart", error);

  return data.flatMap((row) => {
    const d = row.designs;
    if (!d) return [];
    const config = designConfigSchema.safeParse(d.config);
    const document = designDocumentSchema.safeParse(d.document);
    return [
      {
        id: row.id,
        quantity: row.quantity,
        design: {
          id: d.id,
          name: d.name,
          productSlug: d.products?.slug ?? null,
          productName: d.products?.name ?? null,
          config: config.success ? config.data : null,
          document: document.success ? document.data : null,
        },
      },
    ];
  });
}

export async function findCartRow(db: Db, id: string): Promise<CartRow | null> {
  return (await listCartRows(db)).find((row) => row.id === id) ?? null;
}

export async function countCartItems(db: Db): Promise<number> {
  const { count, error } = await db.from("cart_items").select("id", { count: "exact", head: true });
  if (error) throw fail("count the cart", error);
  return count ?? 0;
}

/** Insert, or set the quantity if this design is already in the cart. */
export async function upsertCartItem(
  db: Db,
  item: { userId: string; designId: string; quantity: number },
): Promise<string> {
  const { data, error } = await db
    .from("cart_items")
    .upsert(
      { user_id: item.userId, design_id: item.designId, quantity: item.quantity },
      { onConflict: "user_id,design_id" },
    )
    .select("id")
    .single();
  if (error) throw fail("add to the cart", error);
  return data.id;
}

export async function updateCartQuantity(db: Db, id: string, quantity: number): Promise<boolean> {
  const { data, error } = await db
    .from("cart_items")
    .update({ quantity })
    .eq("id", id)
    .select("id");
  if (error) throw fail("update the cart", error);
  return data.length > 0;
}

export async function deleteCartItem(db: Db, id: string): Promise<boolean> {
  const { data, error } = await db.from("cart_items").delete().eq("id", id).select("id");
  if (error) throw fail("update the cart", error);
  return data.length > 0;
}
