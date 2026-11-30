"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, Button, buttonVariants, Label } from "@/components/atoms";

export type AddToCartProps = {
  /** Saved design id, or null while the design isn't saved yet. */
  designId: string | null;
  initialQuantity: number;
  minQuantity: number;
  /** Why adding is blocked right now (unsaved changes, preflight errors), if anything. */
  blockedReason: string | null;
};

/** "Add to cart" for a saved design. The server validates the quantity and ownership. */
export function AddToCart({
  designId,
  initialQuantity,
  minQuantity,
  blockedReason,
}: AddToCartProps) {
  const [quantity, setQuantity] = useState(String(initialQuantity));
  const [state, setState] = useState<
    { status: "idle" | "adding" | "added" } | { status: "error"; message: string }
  >({ status: "idle" });

  async function add() {
    if (!designId) return;
    setState({ status: "adding" });
    try {
      const response = await fetch("/api/v1/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ designId, quantity: Number(quantity) }),
      });
      if (response.ok) {
        setState({ status: "added" });
        return;
      }
      const data = (await response.json().catch(() => null)) as {
        error?: { message?: string; details?: { message?: string }[] };
      } | null;
      setState({
        status: "error",
        message:
          data?.error?.details?.[0]?.message ?? data?.error?.message ?? "Couldn’t add to cart",
      });
    } catch {
      setState({ status: "error", message: "Couldn’t reach the server. Check your connection." });
    }
  }

  const disabled = !designId || blockedReason !== null || state.status === "adding";

  return (
    <div className="flex flex-col gap-2 rounded-card border border-line bg-paper-raised p-4">
      <Label htmlFor="cart-qty">Quantity</Label>
      <div className="flex gap-2">
        <input
          id="cart-qty"
          type="number"
          inputMode="numeric"
          min={minQuantity}
          value={quantity}
          onChange={(e) => {
            setQuantity(e.target.value);
            if (state.status !== "idle") setState({ status: "idle" });
          }}
          className="h-11 w-28 rounded-control border border-line bg-paper-raised px-3 text-base"
        />
        <Button
          className="flex-1"
          disabled={disabled}
          aria-busy={state.status === "adding"}
          onClick={add}
        >
          {state.status === "adding" ? "Adding…" : "Add to cart"}
        </Button>
      </div>
      {blockedReason && <p className="text-xs text-ink-muted">{blockedReason}</p>}
      {state.status === "added" && (
        <Alert tone="success">
          Added to your cart.{" "}
          <Link href="/cart" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            View cart →
          </Link>
        </Alert>
      )}
      {state.status === "error" && <Alert tone="danger">{state.message}</Alert>}
    </div>
  );
}
