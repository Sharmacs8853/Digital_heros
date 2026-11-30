import { getCurrentUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { apiError } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import { cartErrorResponse, getCart } from "@/server/modules/cart";

/** GET /api/v1/cart — the caller's cart, every line priced live. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to see your cart");
  try {
    return Response.json(await getCart(await createServerDb(), createPublicDb()));
  } catch (error) {
    return cartErrorResponse(error);
  }
}
