import { getCurrentUser } from "@/server/shared/auth";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import { proofsErrorResponse, submitUpdatedArtwork } from "@/server/modules/proofs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/v1/orders/:id/lines/:lineNo/artwork — after asking for changes, the
 * customer submits their (re-saved) design; a new proof version is created.
 * 201 { proofId, version } · 401 · 404 · 409 · 422 ARTWORK_REJECTED (with issues)
 */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/orders/[id]/lines/[lineNo]/artwork">,
) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in first");

  const { id, lineNo } = await ctx.params;
  const line = Number(lineNo);
  if (!UUID.test(id) || !Number.isSafeInteger(line) || line < 1) {
    return apiError(404, "NOT_FOUND", "Order line not found");
  }

  try {
    const result = await submitUpdatedArtwork(
      await createServerDb(),
      createAdminDb(),
      user.id,
      id,
      line,
    );
    return Response.json(result, { status: 201 });
  } catch (error) {
    return proofsErrorResponse(error);
  }
}
