"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button } from "@/components/atoms";

export type VariableDataUploadProps = {
  orderId: string;
  lineNo: number;
  /** {{fields}} the artwork uses = the columns the CSV must have. */
  fields: string[];
  current: { fileName: string; rowCount: number; uploadedAt: string } | null;
  /** True once a proof is approved: the data can't change anymore. */
  locked: boolean;
};

type Problem = { row: number | null; message: string };

/** PRD §7 CSV merge: upload one row per item (e.g. bib number + name). */
export function VariableDataUpload({
  orderId,
  lineNo,
  fields,
  current,
  locked,
}: VariableDataUploadProps) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<{ message: string; problems: Problem[] } | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`/api/v1/orders/${orderId}/lines/${lineNo}/variable-data`, {
        method: "POST",
        body: form,
      });
      const data = (await response.json().catch(() => null)) as {
        summary?: { rowCount: number };
        proofVersion?: number | null;
        error?: { message?: string; details?: Problem[] };
      } | null;
      if (!response.ok) {
        setError({
          message: data?.error?.message ?? "Couldn’t use this CSV",
          problems: Array.isArray(data?.error?.details) ? data.error.details : [],
        });
        return;
      }
      setDone(
        `${data?.summary?.rowCount ?? 0} rows checked and saved.` +
          (data?.proofVersion ? ` A new proof (v${data.proofVersion}) shows row 1.` : ""),
      );
      startTransition(() => router.refresh());
    } catch {
      setError({ message: "Couldn’t reach the server. Check your connection.", problems: [] });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const sample = `${fields.join(",")}\n${fields.map((f, i) => (i === 0 ? "101" : `Example ${f}`)).join(",")}`;

  return (
    <div className="flex flex-col gap-3 rounded-control border border-line bg-paper p-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">Variable data (CSV)</p>
        <p className="text-xs text-ink-muted">
          One row per item. Columns needed:{" "}
          {fields.map((f) => (
            <code key={f} className="mr-1 rounded bg-line/50 px-1 font-mono">
              {f}
            </code>
          ))}
        </p>
      </div>

      {current ? (
        <p className="text-sm">
          ✓ <span className="font-medium">{current.fileName}</span> — {current.rowCount} rows. Every
          row gets its own print file.
        </p>
      ) : (
        <p className="text-sm text-ink-muted">No CSV uploaded yet.</p>
      )}

      {!locked && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={current ? "secondary" : "primary"}
            disabled={busy}
            aria-busy={busy}
            onClick={() => input.current?.click()}
          >
            {busy ? "Checking every row…" : current ? "Replace CSV" : "Upload CSV"}
          </Button>
          <a
            className="text-xs text-accent underline-offset-4 hover:underline"
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(sample)}`}
            download="template.csv"
          >
            Download a template
          </a>
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => upload(e.target.files?.[0])}
          />
        </div>
      )}
      {locked && <p className="text-xs text-ink-muted">Locked — the proof is approved.</p>}

      {done && <Alert tone="success">{done}</Alert>}
      {error && (
        <Alert tone="danger">
          {error.message}
          {error.problems.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {error.problems.map((p, i) => (
                <li key={i}>{p.message}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}
    </div>
  );
}
