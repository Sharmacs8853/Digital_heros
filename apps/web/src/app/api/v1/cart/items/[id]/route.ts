import { updateCartItemSchema } from "@dh/core";
import { getCurrentUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { apiError, readJsonBody } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import { cartErrorResponse, removeFromCart, setCartQuantity } from "@/server/modules/cart";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** PATCH /api/v1/cart/items/:id — change the quantity. Body: { quantity } */
export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/cart/items/[id]">) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to use the cart");
  const { id } = await ctx.params;
  if (!UUID.test(id))
    return apiError(404, "CART_ITEM_NOT_FOUND", "That item is no longer in your cart");

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = updateCartItemSchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError(422, "INVALID_REQUEST", parsed.error.issues[0]?.message ?? "Invalid quantity");
  }

  try {
    await setCartQuantity(await createServerDb(), createPublicDb(), id, parsed.data.quantity);
    return new Response(null, { status: 204 });
  } catch (error) {
    return cartErrorResponse(error);
  }
}

/** DELETE /api/v1/cart/items/:id — remove a line. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/v1/cart/items/[id]">) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to use the cart");
  const { id } = await ctx.params;
  if (!UUID.test(id))
    return apiError(404, "CART_ITEM_NOT_FOUND", "That item is no longer in your cart");

  try {
    await removeFromCart(await createServerDb(), id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return cartErrorResponse(error);
  }
}
