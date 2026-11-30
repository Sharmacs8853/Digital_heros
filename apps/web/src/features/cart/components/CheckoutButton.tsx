"use client";

import { useState } from "react";
import { Alert, Button } from "@/components/atoms";

/**
 * Starts checkout: the server re-prices the cart, creates the order and returns
 * Stripe's hosted payment page URL. Card details never touch our servers (PCI).
 */
export function CheckoutButton({ disabled }: { disabled: boolean }) {
  const [state, setState] = useState<{ busy: boolean; error: string | null }>({
    busy: false,
    error: null,
  });

  async function checkout() {
    setState({ busy: true, error: null });
    try {
      const response = await fetch("/api/v1/checkout", { method: "POST" });
      const data = (await response.json().catch(() => null)) as {
        url?: string;
        error?: { message?: string };
      } | null;
      if (response.ok && data?.url) {
        window.location.assign(data.url); // full navigation to Stripe
        return;
      }
      setState({ busy: false, error: data?.error?.message ?? "Couldn’t start checkout" });
    } catch {
      setState({ busy: false, error: "Couldn’t reach the server. Check your connection." });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button fullWidth disabled={disabled || state.busy} aria-busy={state.busy} onClick={checkout}>
        {state.busy ? "Opening secure payment…" : "Checkout"}
      </Button>
      {state.error && <Alert tone="danger">{state.error}</Alert>}
    </div>
  );
}
