import { getCurrentUser } from "@/server/shared/auth";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import { OrderLineNotFoundError, renderOrderLine } from "@/server/modules/print";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/v1/admin/orders/:id/lines/:lineNo/render?format=png|pdf  (admins only)
 * Renders the order line's artwork snapshot with the print engine. Step 5A preview;
 * stored print files behind the proof-approval gate arrive in 5C.
 */
export async function GET(
  request: Request,
  ctx: RouteContext<"/api/v1/admin/orders/[id]/lines/[lineNo]/render">,
) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in first");
  if (user.role !== "admin") return apiError(403, "FORBIDDEN", "Admins only");

  const { id, lineNo } = await ctx.params;
  const line = Number(lineNo);
  if (!UUID.test(id) || !Number.isSafeInteger(line) || line < 1) {
    return apiError(404, "NOT_FOUND", "Order line not found");
  }
  const format = new URL(request.url).searchParams.get("format") === "pdf" ? "pdf" : "png";

  try {
    const rendered = await renderOrderLine(await createServerDb(), createAdminDb(), id, line);
    const body = format === "pdf" ? rendered.pdf : rendered.png;
    return new Response(Buffer.from(body), {
      headers: {
        "Content-Type": format === "pdf" ? "application/pdf" : "image/png",
        "Content-Disposition": `inline; filename="${rendered.fileName(format)}"`,
        "Cache-Control": "private, no-store",
        "X-Render-DPI": String(rendered.dpi),
        "X-Render-Size": `${rendered.widthPx}x${rendered.heightPx}`,
      },
    });
  } catch (error) {
    if (error instanceof OrderLineNotFoundError) {
      return apiError(404, "NOT_FOUND", "Order line not found");
    }
    console.error("Render failed", error instanceof Error ? error.stack : error);
    return apiError(500, "RENDER_FAILED", "Couldn't render this artwork");
  }
}
