import "server-only";
import {
  checkVariableData,
  CSV_LIMITS,
  CsvError,
  designDocumentSchema,
  extractFields,
  parseCsv,
  type Json,
} from "@dh/core";
import type { Db } from "@/server/shared/db";
import { loadServerMeasure } from "@/server/modules/print";
import {
  ArtworkRejectedError,
  ProofConflictError,
  ProofNotFoundError,
  VariableDataRejectedError,
} from "./proofs.errors";
import { createProof } from "./proofs.service";

export type VariableDataSummary = {
  fileName: string;
  rowCount: number;
  columns: string[];
  uploadedAt: string;
};

/** CSV summaries for an order's lines, keyed by order_item id (RLS: owner or admin). */
export async function getOrderVariableData(
  userDb: Db,
  orderId: string,
): Promise<Record<string, VariableDataSummary>> {
  const { data, error } = await userDb
    .from("variable_data_sets")
    .select("order_item_id, file_name, row_count, columns, uploaded_at")
    .eq("order_id", orderId);
  if (error) throw new Error(`Failed to load CSV data: ${error.message}`, { cause: error });
  return Object.fromEntries(
    data.map((d) => [
      d.order_item_id,
      {
        fileName: d.file_name,
        rowCount: d.row_count,
        columns: d.columns,
        uploadedAt: d.uploaded_at,
      },
    ]),
  );
}

/**
 * Customer uploads the CSV for a variable-data line (PRD §7). Server-side checks:
 * size and shape (parseCsv), every {{field}} has a column, no empty values, and
 * every row fits its text box with the real fonts. Locked after approval.
 * If a proof was already sent, the next version is created showing row 1.
 */
export async function uploadVariableData(
  userDb: Db,
  adminDb: Db,
  customerId: string,
  orderId: string,
  lineNo: number,
  file: File,
): Promise<{ summary: VariableDataSummary; proofVersion: number | null }> {
  // RLS: only the customer's own order lines are visible here.
  const { data: line, error } = await userDb
    .from("order_items")
    .select("id, design_document, orders!inner ( user_id ), proofs ( status )")
    .eq("order_id", orderId)
    .eq("line_no", lineNo)
    .maybeSingle();
  if (error) throw new Error(`Failed to load the order line: ${error.message}`, { cause: error });
  if (!line || line.orders.user_id !== customerId)
    throw new ProofNotFoundError("Order line not found");
  if (line.proofs.some((p) => p.status === "approved")) {
    throw new ProofConflictError("This line is approved; its data can't change anymore");
  }

  const doc = designDocumentSchema.parse(line.design_document);
  const fields = extractFields(doc);
  if (fields.length === 0) {
    throw new ArtworkRejectedError("This design has no {{fields}}, so it doesn't use a CSV");
  }
  if (file.size > CSV_LIMITS.maxBytes) {
    throw new VariableDataRejectedError(
      `The CSV is too big (max ${CSV_LIMITS.maxBytes / 1024} KB)`,
    );
  }

  let parsed;
  try {
    parsed = parseCsv(await file.text());
  } catch (cause) {
    if (cause instanceof CsvError) throw new VariableDataRejectedError(cause.message);
    throw cause;
  }

  const problems = checkVariableData(doc, parsed, await loadServerMeasure());
  if (problems.length > 0) {
    throw new VariableDataRejectedError(
      `${problems.length === 25 ? "25+" : problems.length} problem(s) in the CSV`,
      problems,
    );
  }

  // Keep only the columns the design uses (no stray personal data stored).
  const rows = parsed.rows.map((row) => Object.fromEntries(fields.map((f) => [f, row[f] ?? ""])));
  const fileName = (file.name || "data.csv").slice(0, 200);
  const { data: saved, error: saveError } = await adminDb
    .from("variable_data_sets")
    .upsert(
      {
        order_id: orderId,
        order_item_id: line.id,
        file_name: fileName,
        columns: fields,
        rows: rows as Json,
        row_count: rows.length,
        uploaded_by: customerId,
        uploaded_at: new Date().toISOString(),
      },
      { onConflict: "order_item_id" },
    )
    .select("file_name, row_count, columns, uploaded_at")
    .single();
  if (saveError)
    throw new Error(`Failed to save the CSV: ${saveError.message}`, { cause: saveError });

  // A proof already exists → show the merged artwork in a fresh version.
  const proofVersion =
    line.proofs.length > 0
      ? (await createProof(adminDb, customerId, orderId, lineNo)).version
      : null;

  return {
    summary: {
      fileName: saved.file_name,
      rowCount: saved.row_count,
      columns: saved.columns,
      uploadedAt: saved.uploaded_at,
    },
    proofVersion,
  };
}
