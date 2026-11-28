import { saveDesignRequestSchema } from "@dh/core";
import { getCurrentUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { apiError, readJsonBody } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import { designErrorResponse, saveDesign } from "@/server/modules/designs";

/**
 * POST /api/v1/designs — save a new design for the signed-in user.
 * Body: { productSlug, name, config: { widthMm, heightMm, options }, document }
 * 201 { id, issues } · 401 · 404 · 422 INVALID_REQUEST | INVALID_CONFIGURATION | INVALID_DESIGN
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to save designs");

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = saveDesignRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError(
      422,
      "INVALID_REQUEST",
      "Request body has the wrong shape",
      parsed.error.issues,
    );
  }

  try {
    const result = await saveDesign(await createServerDb(), createPublicDb(), user.id, parsed.data);
    return Response.json(result, { status: 201 });
  } catch (error) {
    return designErrorResponse(error);
  }
}
