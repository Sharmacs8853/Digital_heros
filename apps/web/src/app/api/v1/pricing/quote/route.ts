import { quoteRequestSchema } from "@dh/core";
import { createPublicDb } from "@/server/shared/db";
import { apiError, readJsonBody } from "@/server/shared/http";
import { pricingErrorResponse, quotePrice } from "@/server/modules/pricing";

/**
 * POST /api/v1/pricing/quote — stateless price calculation. Public, no DB write.
 * Body: { productSlug, widthMm?, heightMm?, quantity, options? }
 * 200 PriceBreakdown · 400/413/415 bad body · 422 INVALID_REQUEST | INVALID_CONFIGURATION · 404
 * TODO(phase-2): rate limit (60/min per IP) before going public.
 */
export async function POST(request: Request) {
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
    const breakdown = await quotePrice(createPublicDb(), parsed.data);
    return Response.json(breakdown);
  } catch (error) {
    return pricingErrorResponse(error);
  }
}
