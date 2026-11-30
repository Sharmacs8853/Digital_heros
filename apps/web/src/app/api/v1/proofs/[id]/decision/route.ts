import { proofDecisionSchema } from "@dh/core";
import { getCurrentUser } from "@/server/shared/auth";
import { apiError, readJsonBody } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import { decideProof, proofsErrorResponse } from "@/server/modules/proofs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/v1/proofs/:id/decision — the order's customer approves the proof or asks
 * for changes. Body: { decision: "approve" | "request_changes", comment? }
 * 200 { status } · 401 · 404 · 409 already decided · 422
 */
export async function POST(request: Request, ctx: RouteContext<"/api/v1/proofs/[id]/decision">) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in first");

  const { id } = await ctx.params;
  if (!UUID.test(id)) return apiError(404, "NOT_FOUND", "Proof not found");

  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = proofDecisionSchema.safeParse(body.value);
  if (!parsed.success) {
    return apiError(422, "INVALID_REQUEST", parsed.error.issues[0]?.message ?? "Invalid decision");
  }

  try {
    const status = await decideProof(
      await createServerDb(),
      id,
      parsed.data.decision === "approve",
      parsed.data.comment,
    );
    return Response.json({ status });
  } catch (error) {
    return proofsErrorResponse(error);
  }
}
