import "server-only";

/**
 * Shared JSON API conventions for /api/v1 (used by web and the future mobile app).
 * Every error has the same shape: { error: { code, message, details? } }
 */

export type ApiErrorBody = {
  error: { code: string; message: string; details?: unknown };
};

export function apiError(status: number, code: string, message: string, details?: unknown) {
  const body: ApiErrorBody = {
    error: { code, message, ...(details === undefined ? {} : { details }) },
  };
  return Response.json(body, { status });
}

const MAX_JSON_BYTES = 16 * 1024;

export type JsonBody = { ok: true; value: unknown } | { ok: false; response: Response };

/** Read a small JSON body, answering 413 / 415 / 400 instead of throwing. */
export async function readJsonBody(request: Request): Promise<JsonBody> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) {
    return {
      ok: false,
      response: apiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Send JSON with Content-Type: application/json",
      ),
    };
  }

  const text = await request.text();
  if (text.length > MAX_JSON_BYTES) {
    return { ok: false, response: apiError(413, "PAYLOAD_TOO_LARGE", "Request body is too large") };
  }

  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, response: apiError(400, "INVALID_JSON", "Request body is not valid JSON") };
  }
}
