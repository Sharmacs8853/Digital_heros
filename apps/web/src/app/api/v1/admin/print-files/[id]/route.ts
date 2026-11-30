import { getCurrentUser } from "@/server/shared/auth";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError } from "@/server/shared/http";
import { createServerDb } from "@/server/shared/supabase-server";
import { printFileDownloadUrl } from "@/server/modules/print";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/v1/admin/print-files/:id — download a production file (admins only).
 * Redirects to a 60-second signed URL; customers get 403 (PRD §10).
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/v1/admin/print-files/[id]">) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in first");
  if (user.role !== "admin") return apiError(403, "FORBIDDEN", "Admins only");

  const { id } = await ctx.params;
  if (!UUID.test(id)) return apiError(404, "NOT_FOUND", "File not found");

  try {
    // The admin's own client: RLS on print_files is the second lock on the door.
    const url = await printFileDownloadUrl(await createServerDb(), createAdminDb(), id);
    if (!url) return apiError(404, "NOT_FOUND", "File not found");
    return Response.redirect(url, 302);
  } catch (error) {
    console.error("Download failed", error);
    return apiError(503, "DOWNLOAD_UNAVAILABLE", "Couldn't prepare the download, try again");
  }
}
