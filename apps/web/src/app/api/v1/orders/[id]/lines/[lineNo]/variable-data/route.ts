import { CSV_LIMITS } from "@dh/core";
import { getCurrentUser } from "@/server/shared/auth";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import { proofsErrorResponse, uploadVariableData } from "@/server/modules/proofs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/v1/orders/:id/lines/:lineNo/variable-data — the order's customer uploads
 * the CSV for a {{field}} design (multipart/form-data, field "file").
 * 201 { summary, proofVersion } · 401 · 404 · 409 approved · 413 · 422 CSV_REJECTED (+ row problems)
 */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/v1/orders/[id]/lines/[lineNo]/variable-data">,
) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in first");

  const { id, lineNo } = await ctx.params;
  const line = Number(lineNo);
  if (!UUID.test(id) || !Number.isSafeInteger(line) || line < 1) {
    return apiError(404, "NOT_FOUND", "Order line not found");
  }

  if (Number(request.headers.get("content-length") ?? 0) > CSV_LIMITS.maxBytes + 16 * 1024) {
    return apiError(
      413,
      "FILE_TOO_LARGE",
      `The CSV must be ${CSV_LIMITS.maxBytes / 1024} KB or smaller`,
    );
  }
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    file = null;
  }
  if (!(file instanceof File)) {
    return apiError(
      400,
      "INVALID_FORM",
      "Send the CSV as multipart/form-data in a field named file",
    );
  }

  try {
    const result = await uploadVariableData(
      await createServerDb(),
      createAdminDb(),
      user.id,
      id,
      line,
      file,
    );
    return Response.json(result, { status: 201 });
  } catch (error) {
    return proofsErrorResponse(error);
  }
}
