"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/atoms";

/** Admin: render the line's current artwork as the next proof version. */
export function SendProofButton({
  orderId,
  lineNo,
  label,
}: {
  orderId: string;
  lineNo: number;
  label: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/admin/orders/${orderId}/lines/${lineNo}/proofs`, {
        method: "POST",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(data?.error?.message ?? "Couldn’t send the proof");
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError("Couldn’t reach the server");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="flex items-center gap-2">
      <Button
        size="sm"
        variant="secondary"
        disabled={busy || pending}
        aria-busy={busy || pending}
        onClick={send}
      >
        {busy ? "Rendering…" : label}
      </Button>
      {error && (
        <span className="text-xs text-danger" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
