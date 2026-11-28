import { assetPaths, saveDesignRequestSchema } from "@dh/core";
import { getCurrentUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { apiError, readJsonBody } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import {
  designErrorResponse,
  findDesignById,
  saveDesign,
  signAssetUrls,
} from "@/server/modules/designs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/v1/designs/:id — the caller's design plus short-lived image URLs. */
export async function GET(_request: Request, ctx: RouteContext<"/api/v1/designs/[id]">) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to view designs");

  const { id } = await ctx.params;
  if (!UUID.test(id)) return apiError(404, "DESIGN_NOT_FOUND", "Design not found");

  try {
    const db = await createServerDb();
    const design = await findDesignById(db, id); // RLS: only the owner (or an admin)
    if (!design) return apiError(404, "DESIGN_NOT_FOUND", "Design not found");
    const assetUrls = await signAssetUrls(db, assetPaths(design.document));
    return Response.json({ ...design, assetUrls });
  } catch (error) {
    return designErrorResponse(error);
  }
}

/** PUT /api/v1/designs/:id — replace the caller's design (same body as POST). */
export async function PUT(request: Request, ctx: RouteContext<"/api/v1/designs/[id]">) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to save designs");

  const { id } = await ctx.params;
  if (!UUID.test(id)) return apiError(404, "DESIGN_NOT_FOUND", "Design not found");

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
    const result = await saveDesign(
      await createServerDb(),
      createPublicDb(),
      user.id,
      parsed.data,
      id,
    );
    return Response.json(result);
  } catch (error) {
    return designErrorResponse(error);
  }
}
