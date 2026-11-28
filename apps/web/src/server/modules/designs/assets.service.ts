import "server-only";
import { randomUUID } from "node:crypto";
import { imageSize } from "image-size";
import type { Db } from "@/server/shared/db";
import { AssetRejectedError, DesignStorageError } from "./designs.errors";

export const DESIGN_ASSETS_BUCKET = "design-assets";

/** Below Vercel's 4.5 MB request-body limit for serverless functions. */
export const MAX_ASSET_BYTES = 4 * 1024 * 1024;

const ALLOWED = {
  png: { mime: "image/png", ext: "png" },
  jpg: { mime: "image/jpeg", ext: "jpg" },
  webp: { mime: "image/webp", ext: "webp" },
} as const;

const MIN_PX = 16;
const MAX_PX = 12_000;
const SIGNED_URL_SECONDS = 60 * 60;

export type UploadedAsset = {
  assetPath: string;
  widthPx: number;
  heightPx: number;
  url: string;
};

/**
 * Server-side preflight + upload for customer artwork (PRD §6 upload path).
 * The TYPE is read from the file's bytes (magic numbers), never from its name or
 * the browser's MIME header, so a renamed .exe is rejected. SVG is not accepted
 * yet: it can carry scripts and needs sanitising first (ADR-015).
 */
export async function uploadDesignAsset(
  adminDb: Db,
  userId: string,
  file: File,
): Promise<UploadedAsset> {
  if (file.size > MAX_ASSET_BYTES) {
    throw new AssetRejectedError(413, "FILE_TOO_LARGE", "Images must be 4 MB or smaller");
  }
  if (file.size === 0) {
    throw new AssetRejectedError(422, "FILE_EMPTY", "That file is empty");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let info: ReturnType<typeof imageSize>;
  try {
    info = imageSize(bytes);
  } catch {
    throw new AssetRejectedError(415, "UNSUPPORTED_FILE", "Upload a PNG, JPG or WebP image");
  }

  const kind = ALLOWED[info.type as keyof typeof ALLOWED];
  if (!kind) {
    throw new AssetRejectedError(415, "UNSUPPORTED_FILE", "Upload a PNG, JPG or WebP image");
  }

  const { width, height } = info;
  if (!width || !height || width < MIN_PX || height < MIN_PX) {
    throw new AssetRejectedError(422, "IMAGE_TOO_SMALL", `Images must be at least ${MIN_PX} px`);
  }
  if (width > MAX_PX || height > MAX_PX) {
    throw new AssetRejectedError(422, "IMAGE_TOO_LARGE", `Images must be at most ${MAX_PX} px`);
  }

  // <user id>/<random>.<ext> — the folder is what the storage RLS policy checks.
  const assetPath = `${userId}/${randomUUID()}.${kind.ext}`;
  const bucket = adminDb.storage.from(DESIGN_ASSETS_BUCKET);

  const { error } = await bucket.upload(assetPath, bytes, {
    contentType: kind.mime,
    upsert: false,
  });
  if (error) throw new DesignStorageError(`Upload failed: ${error.message}`, { cause: error });

  const signed = await bucket.createSignedUrl(assetPath, SIGNED_URL_SECONDS);
  if (signed.error) {
    throw new DesignStorageError(`Signing failed: ${signed.error.message}`, {
      cause: signed.error,
    });
  }

  return { assetPath, widthPx: width, heightPx: height, url: signed.data.signedUrl };
}

/**
 * Short-lived URLs for a design's images. Uses the CALLER's client, so storage RLS
 * only signs files in their own folder (admins: any).
 */
export async function signAssetUrls(
  userDb: Db,
  paths: readonly string[],
): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await userDb.storage
    .from(DESIGN_ASSETS_BUCKET)
    .createSignedUrls([...paths], SIGNED_URL_SECONDS);
  if (error) throw new DesignStorageError(`Signing failed: ${error.message}`, { cause: error });

  const urls: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) urls[item.path] = item.signedUrl;
  }
  return urls;
}
