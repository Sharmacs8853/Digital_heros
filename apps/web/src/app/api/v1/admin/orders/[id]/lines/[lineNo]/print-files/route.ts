import { z } from "zod";
import { getCurrentUser } from "@/server/shared/auth";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError } from "@/server/shared/http";
import {
  ApprovalGateError,
  getLinePrintState,
  PrintJobError,
  runPrintJob,
} from "@/server/modules/print";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bodySchema = z.object({ regenerate: z.boolean().optional() }).default({});

type Ctx = RouteContext<"/api/v1/admin/orders/[id]/lines/[lineNo]/print-files">;

async function guard(ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return { response: apiError(401, "UNAUTHENTICATED", "Log in first") };
  if (user.role !== "admin") return { response: apiError(403, "FORBIDDEN", "Admins only") };
  const { id, lineNo } = await ctx.params;
  const line = Number(lineNo);
  if (!UUID.test(id) || !Number.isSafeInteger(line) || line < 1) {
    return { response: apiError(404, "NOT_FOUND", "Order line not found") };
  }
  return { user, orderId: id, lineNo: line };
}

function errorResponse(error: unknown) {
  if (error instanceof ApprovalGateError) return apiError(409, "APPROVAL_REQUIRED", error.message);
  if (error instanceof PrintJobError && error.message === "Order line not found") {
    return apiError(404, "NOT_FOUND", error.message);
  }
  console.error("Print job failed", error instanceof Error ? error.stack : error);
  return apiError(500, "PRINT_JOB_FAILED", "Rendering failed. Try again.");
}

/** GET — approval gate, job progress and files of one order line (admins only). */
export async function GET(_request: Request, ctx: Ctx) {
  const g = await guard(ctx);
  if ("response" in g) return g.response;
  try {
    return Response.json(await getLinePrintState(createAdminDb(), g.orderId, g.lineNo));
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * POST — start or continue rendering the print files from the APPROVED proof.
 * Call again until job.status is "done". Body: { regenerate?: boolean }
 * 200 LinePrintState · 409 APPROVAL_REQUIRED (gate closed)
 */
export async function POST(request: Request, ctx: Ctx) {
  const g = await guard(ctx);
  if ("response" in g) return g.response;
  const raw: unknown = await request.json().catch(() => ({}));
  const body = bodySchema.safeParse(raw ?? {});
  try {
    return Response.json(
      await runPrintJob(createAdminDb(), g.user.id, g.orderId, g.lineNo, {
        regenerate: body.success ? body.data.regenerate : false,
      }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
