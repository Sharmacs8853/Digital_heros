"use client";

import { useCallback, useState } from "react";
import type { PriceBreakdown, QuoteRequest } from "@dh/core";

export type SaveQuoteState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved"; quoteId: string; expiresAt: string; breakdown: PriceBreakdown }
  | { status: "login-required" }
  | { status: "error"; message: string };

/**
 * Saves a quote through POST /api/v1/quotes (the same API the mobile app will use).
 * The server re-prices the configuration; the returned breakdown is authoritative.
 */
export function useSaveQuote() {
  const [state, setState] = useState<SaveQuoteState>({ status: "idle" });

  const save = useCallback(async (request: QuoteRequest) => {
    setState({ status: "saving" });
    try {
      const response = await fetch("/api/v1/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const body: unknown = await response.json().catch(() => null);

      if (response.status === 201 && isSavedQuote(body)) {
        setState({ status: "saved", ...body });
      } else if (response.status === 401) {
        setState({ status: "login-required" });
      } else {
        setState({ status: "error", message: errorMessage(body) });
      }
    } catch {
      setState({ status: "error", message: "Couldn’t reach the server. Check your connection." });
    }
  }, []);

  const reset = useCallback(() => setState({ status: "idle" }), []);

  return { state, save, reset };
}

function isSavedQuote(
  body: unknown,
): body is { quoteId: string; expiresAt: string; breakdown: PriceBreakdown } {
  return (
    typeof body === "object" &&
    body !== null &&
    "quoteId" in body &&
    "breakdown" in body &&
    typeof body.quoteId === "string"
  );
}

function errorMessage(body: unknown): string {
  if (typeof body === "object" && body !== null && "error" in body) {
    const error = body.error;
    if (typeof error === "object" && error !== null && "message" in error) {
      return String(error.message);
    }
  }
  return "Something went wrong. Please try again.";
}
