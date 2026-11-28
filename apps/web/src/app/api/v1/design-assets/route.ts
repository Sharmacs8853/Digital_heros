import { getCurrentUser } from "@/server/shared/auth";
import { createAdminDb } from "@/server/shared/db-admin";
import { apiError } from "@/server/shared/http";
import { designErrorResponse, MAX_ASSET_BYTES, uploadDesignAsset } from "@/server/modules/designs";

/**
 * POST /api/v1/design-assets — upload a logo/image for the designer.
 * multipart/form-data with one field "file". Signed-in users only.
 * 201 { assetPath, widthPx, heightPx, url } · 401 · 413 · 415 · 422
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to upload images");

  // Reject oversized bodies before reading them into memory.
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_ASSET_BYTES + 64 * 1024) {
    return apiError(413, "FILE_TOO_LARGE", "Images must be 4 MB or smaller");
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return apiError(
      400,
      "INVALID_FORM",
      "Send the image as multipart/form-data in a field named file",
    );
  }
  if (!(file instanceof File)) {
    return apiError(
      400,
      "INVALID_FORM",
      "Send the image as multipart/form-data in a field named file",
    );
  }

  try {
    const asset = await uploadDesignAsset(createAdminDb(), user.id, file);
    return Response.json(asset, { status: 201 });
  } catch (error) {
    return designErrorResponse(error);
  }
}
