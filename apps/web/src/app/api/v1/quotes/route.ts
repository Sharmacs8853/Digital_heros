import { quoteRequestSchema } from "@dh/core";
import { getCurrentUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError, readJsonBody } from "@/server/shared/http";
import { pricingErrorResponse, saveQuote } from "@/server/modules/pricing";

/**
 * POST /api/v1/quotes — re-price on the server and save the quote (future cart line).
 * Signed-in users only for now; guest quotes (guest_id cookie) arrive with the cart.
 * 201 { quoteId, expiresAt, breakdown } · 401 · 404 · 422
 * TODO(phase-2): Idempotency-Key header so a double-click doesn't save twice.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to save a quote");

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = quoteRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError(
      422,
      "INVALID_REQUEST",
      "Request body has the wrong shape",
      parsed.error.issues,
    );
  }

  try {
    const saved = await saveQuote(createPublicDb(), createAdminDb(), user.id, parsed.data);
    return Response.json(saved, { status: 201 });
  } catch (error) {
    return pricingErrorResponse(error);
  }
}
