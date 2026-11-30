"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, Badge, Button } from "@/components/atoms";

export type PrintFilesPanelProps = {
  orderId: string;
  lineNo: number;
  /** Approved proof version; null = gate closed. */
  approvedVersion: number | null;
  job: {
    status: "queued" | "running" | "done" | "failed";
    done: number;
    total: number;
    error: string | null;
  } | null;
  files: { id: string; rowNo: number | null; kind: string; fileName: string; bytes: number }[];
};

const MAX_CALLS = 300;

/**
 * Admin: generate the production files from the approved proof, follow the progress
 * of long (CSV) jobs, and download the files. Locked until the proof is approved.
 */
export function PrintFilesPanel({
  orderId,
  lineNo,
  approvedVersion,
  job,
  files,
}: PrintFilesPanelProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (approvedVersion === null) {
    return (
      <p className="text-xs text-ink-muted">
        🔒 Print files unlock once the customer approves a proof.
      </p>
    );
  }

  async function generate(regenerate: boolean) {
    setError(null);
    setProgress({ done: 0, total: job?.total ?? 1 });
    try {
      // Each call renders what fits in ~20 s; keep calling until the job is done.
      for (let i = 0; i < MAX_CALLS; i += 1) {
        const response = await fetch(
          `/api/v1/admin/orders/${orderId}/lines/${lineNo}/print-files`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ regenerate: regenerate && i === 0 }),
          },
        );
        const data = (await response.json().catch(() => null)) as {
          job?: { status: string; done: number; total: number; error: string | null } | null;
          error?: { message?: string };
        } | null;
        if (!response.ok || !data?.job) {
          setError(data?.error?.message ?? "Rendering failed");
          break;
        }
        setProgress({ done: data.job.done, total: data.job.total });
        if (data.job.status === "done") break;
        if (data.job.status === "failed") {
          setError(data.job.error ?? "Rendering failed");
          break;
        }
      }
    } catch {
      setError("Couldn’t reach the server");
    } finally {
      setProgress(null);
      startTransition(() => router.refresh());
    }
  }

  const done = job?.status === "done";
  const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {done ? (
          <Badge tone="success">Ready for production · from proof v{approvedVersion}</Badge>
        ) : (
          <Badge tone="accent">Proof v{approvedVersion} approved</Badge>
        )}
        {progress ? (
          <span className="text-xs text-ink-muted" role="status">
            Rendering {progress.done}/{progress.total}…
          </span>
        ) : (
          <Button size="sm" variant={done ? "ghost" : "primary"} onClick={() => generate(done)}>
            {done
              ? "Regenerate files"
              : job?.status === "failed"
                ? "Retry print files"
                : "Generate print files"}
          </Button>
        )}
      </div>
      {job?.status === "failed" && !progress && (
        <Alert tone="danger">Last run failed: {job.error}</Alert>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
      {files.length > 0 && files.length <= 6 && <FileList files={files} kb={kb} />}
      {files.length > 6 && (
        // CSV jobs produce 2 files per row: keep the admin page short.
        <details className="text-xs">
          <summary className="cursor-pointer text-ink-muted">
            {files.length} files ({files.length / 2} rows × PDF + PNG)
          </summary>
          <FileList files={files} kb={kb} />
        </details>
      )}
    </div>
  );
}

function FileList({
  files,
  kb,
}: {
  files: PrintFilesPanelProps["files"];
  kb: (bytes: number) => string;
}) {
  return (
    <ul className="flex flex-col gap-0.5 font-mono text-xs">
      {files.map((file) => (
        <li key={file.id}>
          {/* Plain <a>: a file download through an admin-only redirect. */}
          <a
            href={`/api/v1/admin/print-files/${file.id}`}
            className="text-accent underline-offset-4 hover:underline"
          >
            {file.fileName}
          </a>{" "}
          <span className="text-ink-muted">({kb(file.bytes)})</span>
        </li>
      ))}
    </ul>
  );
}
