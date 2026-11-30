"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/atoms";

export type CartLineControlsProps = {
  itemId: string;
  quantity: number;
  label: string;
};

/**
 * Quantity + remove for one cart line. Changes go to the cart API; the server then
 * re-prices the whole cart (router.refresh), so the browser never computes totals.
 */
export function CartLineControls({ itemId, quantity, label }: CartLineControlsProps) {
  const router = useRouter();
  const [value, setValue] = useState(String(quantity));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function send(method: "PATCH" | "DELETE", body?: unknown) {
    setError(null);
    try {
      const response = await fetch(`/api/v1/cart/items/${itemId}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: { message?: string; details?: { message?: string }[] };
        } | null;
        setError(
          data?.error?.details?.[0]?.message ?? data?.error?.message ?? "Couldn’t update the cart",
        );
        setValue(String(quantity));
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError("Couldn’t reach the server. Check your connection.");
    }
  }

  function commitQuantity() {
    const next = Number(value);
    if (!Number.isFinite(next) || next === quantity) {
      setValue(String(quantity));
      return;
    }
    void send("PATCH", { quantity: next });
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor={`qty-${itemId}`}>
          Quantity for {label}
        </label>
        <input
          id={`qty-${itemId}`}
          type="number"
          inputMode="numeric"
          min={1}
          value={value}
          disabled={pending}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commitQuantity}
          onKeyDown={(e) => e.key === "Enter" && commitQuantity()}
          className="h-10 w-24 rounded-control border border-line bg-paper-raised px-3 text-base"
        />
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => void send("DELETE")}
          aria-label={`Remove ${label} from cart`}
        >
          Remove
        </Button>
      </div>
      {error && (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
