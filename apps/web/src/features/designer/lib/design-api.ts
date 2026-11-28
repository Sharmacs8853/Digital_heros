import type { DesignIssue, SaveDesignRequest } from "@dh/core";

/**
 * Thin client for the designer's REST endpoints (the same ones a mobile app uses).
 * Every function resolves to { ok: true, ... } or { ok: false, message } — no throws,
 * so the UI can always show a friendly message.
 */

export type ApiResult<T> = ({ ok: true } & T) | { ok: false; status: number; message: string };

export type UploadedAsset = { assetPath: string; widthPx: number; heightPx: number; url: string };

export async function uploadAsset(file: File): Promise<ApiResult<UploadedAsset>> {
  const form = new FormData();
  form.append("file", file);
  return request<UploadedAsset>("/api/v1/design-assets", { method: "POST", body: form });
}

export async function saveDesignRemote(
  body: SaveDesignRequest,
  id: string | null,
): Promise<ApiResult<{ id: string; issues: DesignIssue[] }>> {
  return request(id ? `/api/v1/designs/${id}` : "/api/v1/designs", {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function request<T>(url: string, init: RequestInit): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, init);
    const body: unknown = await response.json().catch(() => null);
    if (response.ok) return { ok: true, ...(body as T) };
    return { ok: false, status: response.status, message: errorMessage(response.status, body) };
  } catch {
    return { ok: false, status: 0, message: "Couldn’t reach the server. Check your connection." };
  }
}

function errorMessage(status: number, body: unknown): string {
  if (status === 401) return "Your session expired. Log in again to save.";
  if (typeof body === "object" && body !== null && "error" in body) {
    const error = (body as { error: { message?: unknown } }).error;
    if (typeof error?.message === "string") return error.message;
  }
  return "Something went wrong. Please try again.";
}
