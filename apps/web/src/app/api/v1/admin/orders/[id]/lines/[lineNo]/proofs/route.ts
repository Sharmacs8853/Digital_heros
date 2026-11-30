import { getCurrentUser } from "@/server/shared/auth";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError } from "@/server/shared/http";
import { createProof, proofsErrorResponse } from "@/server/modules/proofs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/v1/admin/orders/:id/lines/:lineNo/proofs  (admins only)
 * Render the line's artwork as the next proof version and send it to the customer.
 * 201 { proofId, version } · 401 · 403 · 404 · 409 (order not proofable / already approved)
 */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/v1/admin/orders/[id]/lines/[lineNo]/proofs">,
) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in first");
  if (user.role !== "admin") return apiError(403, "FORBIDDEN", "Admins only");

  const { id, lineNo } = await ctx.params;
  const line = Number(lineNo);
  if (!UUID.test(id) || !Number.isSafeInteger(line) || line < 1) {
    return apiError(404, "NOT_FOUND", "Order line not found");
  }

  try {
    return Response.json(await createProof(createAdminDb(), user.id, id, line), { status: 201 });
  } catch (error) {
    return proofsErrorResponse(error);
  }
}
