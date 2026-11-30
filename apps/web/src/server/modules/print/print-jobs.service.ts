import "server-only";
import {
  applyRecord,
  designDocumentSchema,
  formatOrderNumber,
  printFileName,
  printSpecSchema,
  type DesignDocument,
  type Enums,
} from "@dh/core";
import type { Db } from "@/server/shared/db";
import { storageImageLoader } from "./order-render.service";
import { renderDesignFiles } from "./render.service";

const PRINT_BUCKET = "print-files";
/** Work per call: stays well inside serverless time limits; the client calls again. */
const CHUNK_BUDGET_MS = 20_000;
const LEASE_SECONDS = 60;

/** Print files unlock only after the customer approves a proof (→ 409). */
export class ApprovalGateError extends Error {
  override name = "ApprovalGateError";
}

export class PrintJobError extends Error {
  override name = "PrintJobError";
}

export type PrintJobStatus = Enums<"print_job_status">;

export type PrintFileView = {
  id: string;
  rowNo: number | null;
  kind: "pdf" | "png";
  fileName: string;
  bytes: number;
  dpi: number;
};

export type LinePrintState = {
  /** Version of the approved proof, or null when the gate is still closed. */
  approvedVersion: number | null;
  job: {
    id: string;
    status: PrintJobStatus;
    done: number;
    total: number;
    error: string | null;
  } | null;
  files: PrintFileView[];
};

const fail = (what: string, error: { message: string }) =>
  new PrintJobError(`Failed to ${what}: ${error.message}`, { cause: error });

type LineContext = {
  itemId: string;
  lineNo: number;
  productSlug: string;
  dpi: number;
  orderNumber: number;
  paidAt: string;
  approved: { id: string; version: number; document: DesignDocument } | null;
};

async function loadLineContext(adminDb: Db, orderId: string, lineNo: number): Promise<LineContext> {
  const { data, error } = await adminDb
    .from("order_items")
    .select(
      "id, line_no, product_slug, products ( print_spec ), orders!inner ( order_number, paid_at, created_at ), proofs ( id, version, status, design_document )",
    )
    .eq("order_id", orderId)
    .eq("line_no", lineNo)
    .maybeSingle();
  if (error) throw fail("load the order line", error);
  if (!data || !data.products) throw new PrintJobError("Order line not found");

  const approved = data.proofs.find((p) => p.status === "approved") ?? null;
  return {
    itemId: data.id,
    lineNo: data.line_no,
    productSlug: data.product_slug,
    dpi: printSpecSchema.parse(data.products.print_spec).dpi,
    orderNumber: data.orders.order_number,
    paidAt: data.orders.paid_at ?? data.orders.created_at,
    approved: approved
      ? {
          id: approved.id,
          version: approved.version,
          document: designDocumentSchema.parse(approved.design_document),
        }
      : null,
  };
}

/**
 * CSV rows for variable-data lines (step 5C-2). One row = one artwork.
 * Lines without variable data render once.
 */
export async function loadRows(
  adminDb: Db,
  itemId: string,
): Promise<Record<string, string>[] | null> {
  const { data, error } = await adminDb
    .from("variable_data_sets")
    .select("rows")
    .eq("order_item_id", itemId)
    .maybeSingle();
  if (error) throw fail("load the CSV rows", error);
  return data ? (data.rows as Record<string, string>[]) : null;
}

/**
 * Start (or continue) rendering the print files for one order line. Call repeatedly
 * until the returned job is "done" — each call renders as many rows as fit in the
 * time budget. `regenerate` replaces a finished set of files.
 */
export async function runPrintJob(
  adminDb: Db,
  actorId: string,
  orderId: string,
  lineNo: number,
  options: { regenerate?: boolean } = {},
): Promise<LinePrintState> {
  const ctx = await loadLineContext(adminDb, orderId, lineNo);
  if (!ctx.approved) {
    throw new ApprovalGateError("Print files unlock only after the customer approves a proof");
  }

  let job = await latestJob(adminDb, ctx.itemId);
  const needsNewJob =
    !job || job.status === "failed" || (job.status === "done" && options.regenerate);
  if (needsNewJob) {
    await deleteFiles(adminDb, ctx.itemId);
    const rows = await loadRows(adminDb, ctx.itemId);
    const { data, error } = await adminDb
      .from("print_jobs")
      .insert({
        order_id: orderId,
        order_item_id: ctx.itemId,
        proof_id: ctx.approved.id,
        total_rows: rows?.length ?? 1,
        created_by: actorId,
      })
      .select("id, status, done_rows, total_rows, error")
      .single();
    if (error) throw fail("start the print job", error);
    job = data;
  }
  if (!job) throw new PrintJobError("No print job");

  if (job.status !== "done") {
    await renderChunk(adminDb, orderId, ctx, job.id);
  }
  return getLinePrintState(adminDb, orderId, lineNo);
}

async function renderChunk(adminDb: Db, orderId: string, ctx: LineContext, jobId: string) {
  // Lease: if another request is already rendering this job, just report progress.
  const claimed = await adminDb.rpc("claim_print_job", {
    p_job_id: jobId,
    p_lease_seconds: LEASE_SECONDS,
  });
  if (claimed.error) throw fail("claim the print job", claimed.error);
  const job = claimed.data[0];
  if (!job || !ctx.approved) return;

  const started = Date.now();
  const rows = await loadRows(adminDb, ctx.itemId);
  const loadImage = storageImageLoader(adminDb);
  const folder = formatOrderNumber(ctx.orderNumber);
  let done = job.done_rows;

  try {
    while (done < job.total_rows && Date.now() - started < CHUNK_BUDGET_MS) {
      const rowNo = done + 1;
      const record = rows?.[done];
      const doc = record ? applyRecord(ctx.approved.document, record).doc : ctx.approved.document;
      const name = (ext: "pdf" | "png") =>
        printFileName({
          orderNumber: ctx.orderNumber,
          productSlug: ctx.productSlug,
          paidAt: ctx.paidAt,
          lineNo: ctx.lineNo,
          row: rows ? rowNo : undefined,
          ext,
        });

      const files = await renderDesignFiles(doc, {
        dpi: ctx.dpi,
        loadImage,
        title: name("pdf").replace(/\.pdf$/, ""),
      });

      for (const [kind, bytes] of [
        ["pdf", files.pdf],
        ["png", files.png],
      ] as const) {
        const fileName = name(kind);
        const storagePath = `${folder}/${fileName}`;
        const upload = await adminDb.storage.from(PRINT_BUCKET).upload(storagePath, bytes, {
          contentType: kind === "pdf" ? "application/pdf" : "image/png",
          upsert: true,
        });
        if (upload.error) throw fail(`store ${fileName}`, upload.error);
        const row = await adminDb.from("print_files").upsert(
          {
            job_id: jobId,
            order_id: orderId,
            order_item_id: ctx.itemId,
            row_no: rows ? rowNo : null,
            kind,
            file_name: fileName,
            storage_path: storagePath,
            bytes: bytes.byteLength,
            dpi: files.dpi,
          },
          { onConflict: "storage_path" },
        );
        if (row.error) throw fail(`record ${fileName}`, row.error);
      }

      done = rowNo;
      await adminDb.from("print_jobs").update({ done_rows: done }).eq("id", jobId);
    }

    const finished = done >= job.total_rows;
    await adminDb
      .from("print_jobs")
      .update({
        status: finished ? "done" : "running",
        locked_until: null,
        finished_at: finished ? new Date().toISOString() : null,
      })
      .eq("id", jobId);
  } catch (error) {
    await adminDb
      .from("print_jobs")
      .update({
        status: "failed",
        locked_until: null,
        error: error instanceof Error ? error.message.slice(0, 500) : "Render failed",
      })
      .eq("id", jobId);
    throw error;
  }
}

async function latestJob(adminDb: Db, itemId: string) {
  const { data, error } = await adminDb
    .from("print_jobs")
    .select("id, status, done_rows, total_rows, error")
    .eq("order_item_id", itemId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw fail("load the print job", error);
  return data;
}

/** Remove a previous set of files (storage + rows) before regenerating. */
async function deleteFiles(adminDb: Db, itemId: string) {
  const { data, error } = await adminDb
    .from("print_files")
    .select("id, storage_path")
    .eq("order_item_id", itemId);
  if (error) throw fail("load old files", error);
  if (data.length === 0) return;
  await adminDb.storage.from(PRINT_BUCKET).remove(data.map((f) => f.storage_path));
  await adminDb.from("print_files").delete().eq("order_item_id", itemId);
}

/** Gate, job progress and files for one line (admin views). */
export async function getLinePrintState(
  adminDb: Db,
  orderId: string,
  lineNo: number,
): Promise<LinePrintState> {
  const ctx = await loadLineContext(adminDb, orderId, lineNo);
  const job = await latestJob(adminDb, ctx.itemId);
  const { data: files, error } = await adminDb
    .from("print_files")
    .select("id, row_no, kind, file_name, bytes, dpi")
    .eq("order_item_id", ctx.itemId)
    .order("row_no", { ascending: true, nullsFirst: true })
    .order("kind", { ascending: true });
  if (error) throw fail("load print files", error);

  return {
    approvedVersion: ctx.approved?.version ?? null,
    job: job
      ? {
          id: job.id,
          status: job.status,
          done: job.done_rows,
          total: job.total_rows,
          error: job.error,
        }
      : null,
    files: files.map((f) => ({
      id: f.id,
      rowNo: f.row_no,
      kind: f.kind as "pdf" | "png",
      fileName: f.file_name,
      bytes: f.bytes,
      dpi: f.dpi,
    })),
  };
}

/**
 * Short-lived download link for one print file. `userDb` must be an ADMIN's client:
 * RLS on print_files hides every row from customers (PRD §10).
 */
export async function printFileDownloadUrl(
  userDb: Db,
  adminDb: Db,
  fileId: string,
): Promise<string | null> {
  const { data, error } = await userDb
    .from("print_files")
    .select("storage_path, file_name")
    .eq("id", fileId)
    .maybeSingle();
  if (error) throw fail("load the file", error);
  if (!data) return null;
  const signed = await adminDb.storage
    .from(PRINT_BUCKET)
    .createSignedUrl(data.storage_path, 60, { download: data.file_name });
  if (signed.error) throw fail("sign the download", signed.error);
  return signed.data.signedUrl;
}
