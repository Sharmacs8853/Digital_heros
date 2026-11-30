import { publicEnv } from "@/lib/env/public";
import { getCurrentUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError } from "@/server/shared/http";
import { getStripe } from "@/server/shared/stripe";
import { createServerDb } from "@/server/shared/supabase-server";
import { ordersErrorResponse, startCheckout } from "@/server/modules/orders";

/**
 * POST /api/v1/checkout — turn the caller's cart into an order and a Stripe
 * Checkout Session. No body: everything is re-priced from the server-side cart.
 * 201 { orderId, url } · 401 · 422 CART_NOT_READY · 502 · 503 PAYMENTS_NOT_CONFIGURED
 */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to check out");

  try {
    const result = await startCheckout({
      userDb: await createServerDb(),
      adminDb: createAdminDb(),
      catalogDb: createPublicDb(),
      stripe: getStripe(),
      appUrl: publicEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, ""),
      customer: { id: user.id, email: user.email },
    });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return ordersErrorResponse(error);
  }
}
