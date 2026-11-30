"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const INTERVAL_MS = 3000;
const MAX_TRIES = 10;

/**
 * Shown while an order is still "awaiting payment" right after Stripe redirected
 * back: re-checks the order a few times until the payment confirmation lands.
 */
export function PaymentPendingRefresher() {
  const router = useRouter();
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (tries >= MAX_TRIES) return;
    const timer = setTimeout(() => {
      router.refresh();
      setTries((t) => t + 1);
    }, INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [router, tries]);

  return (
    <p className="text-sm text-ink-muted" role="status" aria-live="polite">
      {tries < MAX_TRIES
        ? "Confirming your payment with Stripe…"
        : "Still waiting for the payment confirmation. Refresh this page in a minute — you won’t be charged twice."}
    </p>
  );
}
