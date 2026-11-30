import { addToCartSchema } from "@dh/core";
import { getCurrentUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { apiError, readJsonBody } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import { addToCart, cartErrorResponse } from "@/server/modules/cart";

/**
 * POST /api/v1/cart/items — add a saved design (or set its quantity if already there).
 * Body: { designId, quantity } · 201 { id } · 401 · 404 · 422
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to use the cart");

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = addToCartSchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError(
      422,
      "INVALID_REQUEST",
      "Request body has the wrong shape",
      parsed.error.issues,
    );
  }

  try {
    const id = await addToCart(await createServerDb(), createPublicDb(), user.id, parsed.data);
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return cartErrorResponse(error);
  }
}
