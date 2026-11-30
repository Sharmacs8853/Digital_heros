"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PROOF_STATUS_LABELS, type DesignIssue, type ProofStatus } from "@dh/core";
import { Alert, Badge, Button, buttonVariants, Label } from "@/components/atoms";

export type ProofReviewProps = {
  orderId: string;
  lineNo: number;
  /** Link to edit the saved design this line came from, if it still exists. */
  editHref: string | null;
  /** Rows in the uploaded CSV (variable data); the proof shows row 1. */
  variableRowCount?: number | null;
  proofs: {
    versions: {
      id: string;
      version: number;
      status: ProofStatus;
      imageUrl: string | null;
      trimInsetPercent: { x: number; y: number };
      createdAt: string;
      customerComment: string | null;
    }[];
    log: {
      version: number;
      action: string;
      actorIsCustomer: boolean;
      comment: string | null;
      createdAt: string;
    }[];
    canSubmitArtwork: boolean;
  } | null;
};

const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

/** PRD §8: see the proof, approve it or ask for changes, and see every version. */
export function ProofReview({
  orderId,
  lineNo,
  editHref,
  proofs,
  variableRowCount,
}: ProofReviewProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [mode, setMode] = useState<"idle" | "changes">("idle");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<{ message: string; issues?: DesignIssue[] } | null>(null);

  const latest = proofs?.versions[0];
  if (!proofs || !latest) {
    return (
      <p className="rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink-muted">
        Our team is preparing your proof. It will appear here for you to approve.
      </p>
    );
  }

  async function post(url: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: { message?: string; details?: DesignIssue[] };
        } | null;
        setError({
          message: data?.error?.message ?? "Something went wrong. Please try again.",
          issues: Array.isArray(data?.error?.details) ? data.error.details : undefined,
        });
        return;
      }
      setMode("idle");
      setComment("");
      startTransition(() => router.refresh());
    } catch {
      setError({ message: "Couldn’t reach the server. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  const decide = (decision: "approve" | "request_changes") =>
    post(
      `/api/v1/proofs/${latest.id}/decision`,
      decision === "approve" ? { decision } : { decision, comment },
    );

  const working = busy || pending;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-medium">Proof v{latest.version}</span>
        <Badge
          tone={
            latest.status === "approved"
              ? "success"
              : latest.status === "pending"
                ? "accent"
                : "neutral"
          }
        >
          {PROOF_STATUS_LABELS[latest.status]}
        </Badge>
      </div>

      {latest.imageUrl && (
        <figure className="flex flex-col gap-1">
          <div className="relative w-full max-w-md overflow-hidden rounded-control border border-line bg-paper">
            {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
            <img
              src={latest.imageUrl}
              alt={`Proof version ${latest.version}`}
              className="block h-auto w-full"
            />
            {latest.trimInsetPercent.x > 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute border border-dashed border-ink/60"
                style={{
                  left: `${latest.trimInsetPercent.x}%`,
                  right: `${latest.trimInsetPercent.x}%`,
                  top: `${latest.trimInsetPercent.y}%`,
                  bottom: `${latest.trimInsetPercent.y}%`,
                }}
              />
            )}
          </div>
          <figcaption className="text-xs text-ink-muted">
            Exactly what will be printed. The dashed line is where it’s cut; anything outside it is
            trimmed off.
            {variableRowCount
              ? ` Showing row 1 of ${variableRowCount} from your CSV; every row was checked to fit.`
              : ""}
          </figcaption>
        </figure>
      )}

      {latest.status === "pending" && mode === "idle" && (
        <div className="flex flex-col gap-3">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-1"
            />
            I’ve checked the spelling, colours and layout. Print it exactly like this.
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!checked || working}
              aria-busy={working}
              onClick={() => decide("approve")}
            >
              Approve proof v{latest.version}
            </Button>
            <Button variant="secondary" disabled={working} onClick={() => setMode("changes")}>
              Request changes
            </Button>
          </div>
        </div>
      )}

      {latest.status === "pending" && mode === "changes" && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`changes-${lineNo}`}>What should change?</Label>
          <textarea
            id={`changes-${lineNo}`}
            rows={3}
            maxLength={2000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full rounded-control border border-line bg-paper-raised px-3 py-2 text-base"
            placeholder="e.g. Make the logo bigger and use a darker blue"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={comment.trim() === "" || working}
              aria-busy={working}
              onClick={() => decide("request_changes")}
            >
              Send change request
            </Button>
            <Button variant="ghost" disabled={working} onClick={() => setMode("idle")}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {latest.status === "changes_requested" && (
        <Alert tone="info">
          You asked for changes: “{latest.customerComment}”.{" "}
          {proofs.canSubmitArtwork && editHref
            ? "Edit your design, save it, then submit it here for a new proof."
            : "Our team will send an updated proof."}
        </Alert>
      )}
      {proofs.canSubmitArtwork && (
        <div className="flex flex-wrap gap-2">
          {editHref && (
            <Link href={editHref} className={buttonVariants({ variant: "secondary" })}>
              Edit design
            </Link>
          )}
          <Button
            disabled={working}
            aria-busy={working}
            onClick={() => post(`/api/v1/orders/${orderId}/lines/${lineNo}/artwork`)}
          >
            Submit updated artwork
          </Button>
        </div>
      )}

      {latest.status === "approved" && (
        <Alert tone="success">
          Approved — this exact version goes to print. Print files are prepared from it.
        </Alert>
      )}

      {error && (
        <Alert tone="danger">
          {error.message}
          {error.issues && error.issues.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {error.issues.map((issue, i) => (
                <li key={i}>{issue.message}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-ink-muted">
          Approval history ({proofs.log.length})
        </summary>
        <ol className="mt-2 flex flex-col gap-1 border-l border-line pl-3">
          {proofs.log.map((entry, i) => (
            <li key={i}>
              <span className="font-mono text-xs text-ink-muted">
                {when.format(new Date(entry.createdAt))}
              </span>{" "}
              v{entry.version} {describe(entry.action, entry.actorIsCustomer)}
              {entry.comment && <span className="text-ink-muted"> — “{entry.comment}”</span>}
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}

function describe(action: string, byCustomer: boolean): string {
  const who = byCustomer ? "you" : "our team";
  switch (action) {
    case "created":
      return `sent by ${who}`;
    case "approved":
      return `approved by ${who}`;
    case "changes_requested":
      return `changes requested by ${who}`;
    case "superseded":
      return "replaced by a newer version";
    default:
      return action;
  }
}
