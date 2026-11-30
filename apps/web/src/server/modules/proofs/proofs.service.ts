import "server-only";
import {
  applyRecord,
  checkVariableData,
  designDocumentSchema,
  hasBlockingIssues,
  printSpecSchema,
  validateDesign,
  type Json,
  type OrderStatus,
  type ProofStatus,
} from "@dh/core";
import type { Db } from "@/server/shared/db";
import { findDesignById } from "@/server/modules/designs";
import {
  loadRows,
  loadServerMeasure,
  renderDesignFiles,
  storageImageLoader,
} from "@/server/modules/print";
import {
  ArtworkRejectedError,
  ProofConflictError,
  ProofNotFoundError,
  ProofsUnavailableError,
  VariableDataRejectedError,
} from "./proofs.errors";

const PROOFS_BUCKET = "proofs";
/** Screen-friendly proof resolution; the print files use the product's full DPI. */
const PROOF_DPI = 150;
const SIGNED_URL_SECONDS = 60 * 60;
const PROOFABLE: readonly OrderStatus[] = ["order", "artwork", "proof"];

const fail = (what: string, error: { message: string }) =>
  new ProofsUnavailableError(`Failed to ${what}: ${error.message}`, { cause: error });

export type ProofView = {
  id: string;
  version: number;
  status: ProofStatus;
  imageUrl: string | null;
  /** Bleed as % of the image (left/right and top/bottom), to draw the trim line. */
  trimInsetPercent: { x: number; y: number };
  createdAt: string;
  decidedAt: string | null;
  customerComment: string | null;
};

export type ProofLogEntry = {
  version: number;
  action: string;
  actorIsCustomer: boolean;
  comment: string | null;
  createdAt: string;
};

export type LineProofs = {
  /** Newest first. */
  versions: ProofView[];
  log: ProofLogEntry[];
  approved: ProofView | null;
  pending: ProofView | null;
  canSubmitArtwork: boolean;
};

/**
 * Proofs of every line of an order, keyed by order_item id, with signed image URLs.
 * `userDb` decides visibility (RLS: owner or admin); `adminDb` signs the URLs.
 */
export async function getOrderProofs(
  userDb: Db,
  adminDb: Db,
  orderId: string,
  customerId: string,
): Promise<Record<string, LineProofs>> {
  const [proofsResult, eventsResult] = await Promise.all([
    userDb
      .from("proofs")
      .select(
        "id, order_item_id, version, status, image_path, created_at, decided_at, customer_comment, canvas:design_document->canvas",
      )
      .eq("order_id", orderId)
      .order("version", { ascending: false }),
    userDb
      .from("proof_events")
      .select("proof_id, action, actor_id, comment, created_at")
      .eq("order_id", orderId)
      .order("created_at", { ascending: true }),
  ]);
  if (proofsResult.error) throw fail("load proofs", proofsResult.error);
  if (eventsResult.error) throw fail("load the approval log", eventsResult.error);

  const proofs = proofsResult.data;
  const urls: Record<string, string> = {};
  if (proofs.length > 0) {
    const { data, error } = await adminDb.storage.from(PROOFS_BUCKET).createSignedUrls(
      proofs.map((p) => p.image_path),
      SIGNED_URL_SECONDS,
    );
    if (error) throw fail("sign proof images", error);
    for (const item of data) if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
  }

  const versionOf = new Map(
    proofs.map((p) => [p.id, { version: p.version, item: p.order_item_id }]),
  );
  const result: Record<string, LineProofs> = {};
  const lineFor = (itemId: string) =>
    (result[itemId] ??= {
      versions: [],
      log: [],
      approved: null,
      pending: null,
      canSubmitArtwork: false,
    });

  for (const p of proofs) {
    const view: ProofView = {
      id: p.id,
      version: p.version,
      status: p.status,
      imageUrl: urls[p.image_path] ?? null,
      trimInsetPercent: trimInset(p.canvas),
      createdAt: p.created_at,
      decidedAt: p.decided_at,
      customerComment: p.customer_comment,
    };
    const line = lineFor(p.order_item_id);
    line.versions.push(view);
    if (p.status === "approved") line.approved = view;
    if (p.status === "pending") line.pending = view;
  }
  for (const e of eventsResult.data) {
    const proof = versionOf.get(e.proof_id);
    if (!proof) continue;
    lineFor(proof.item).log.push({
      version: proof.version,
      action: e.action,
      actorIsCustomer: e.actor_id === customerId,
      comment: e.comment,
      createdAt: e.created_at,
    });
  }
  for (const line of Object.values(result)) {
    line.canSubmitArtwork = !line.approved && line.versions[0]?.status === "changes_requested";
  }
  return result;
}

/** Bleed as a percentage of the full (bleed-included) image, per axis. */
function trimInset(canvas: unknown): { x: number; y: number } {
  const c = canvas as { widthMm?: number; heightMm?: number; bleedMm?: number } | null;
  if (!c?.widthMm || !c.heightMm || !c.bleedMm) return { x: 0, y: 0 };
  return {
    x: (c.bleedMm / (c.widthMm + 2 * c.bleedMm)) * 100,
    y: (c.bleedMm / (c.heightMm + 2 * c.bleedMm)) * 100,
  };
}

type LineRow = {
  id: string;
  line_no: number;
  design_id: string | null;
  design_document: Json;
  product_slug: string;
  products: { print_spec: Json } | null;
  orders: { id: string; status: OrderStatus; order_number: number; user_id: string };
};

async function loadLine(db: Db, orderId: string, lineNo: number): Promise<LineRow> {
  const { data, error } = await db
    .from("order_items")
    .select(
      "id, line_no, design_id, design_document, product_slug, products ( print_spec ), orders!inner ( id, status, order_number, user_id )",
    )
    .eq("order_id", orderId)
    .eq("line_no", lineNo)
    .maybeSingle();
  if (error) throw fail("load the order line", error);
  if (!data) throw new ProofNotFoundError("Order line not found");
  return data as LineRow;
}

/**
 * Render the line's current artwork snapshot as proof v(n+1) (PRD §8).
 * Any older PENDING version is superseded; the order moves to the "proof" stage.
 * `adminDb` = service role (callers check who may do this).
 */
export async function createProof(
  adminDb: Db,
  actorId: string,
  orderId: string,
  lineNo: number,
): Promise<{ proofId: string; version: number }> {
  const line = await loadLine(adminDb, orderId, lineNo);
  if (!PROOFABLE.includes(line.orders.status)) {
    throw new ProofConflictError(`Proofs can't be sent while the order is "${line.orders.status}"`);
  }

  const { data: existing, error } = await adminDb
    .from("proofs")
    .select("id, version, status")
    .eq("order_item_id", line.id);
  if (error) throw fail("load proofs", error);
  if (existing.some((p) => p.status === "approved")) {
    throw new ProofConflictError("This line is already approved");
  }
  const version = Math.max(0, ...existing.map((p) => p.version)) + 1;

  const template = designDocumentSchema.parse(line.design_document);
  // Variable data: the proof shows row 1 filled in; the print job renders every row.
  const rows = await loadRows(adminDb, line.id);
  const doc = rows?.[0] ? applyRecord(template, rows[0]).doc : template;
  const spec = line.products ? printSpecSchema.parse(line.products.print_spec) : null;
  const files = await renderDesignFiles(doc, {
    dpi: Math.min(PROOF_DPI, spec?.dpi ?? PROOF_DPI),
    loadImage: storageImageLoader(adminDb),
    title: `Proof v${version}`,
  });

  const imagePath = `${orderId}/L${lineNo}-v${version}.png`;
  const upload = await adminDb.storage
    .from(PROOFS_BUCKET)
    .upload(imagePath, files.png, { contentType: "image/png", upsert: false });
  if (upload.error) throw fail("store the proof image", upload.error);

  // Only one proof per line may be pending: retire the previous one first.
  const superseded = await adminDb
    .from("proofs")
    .update({ status: "superseded" })
    .eq("order_item_id", line.id)
    .eq("status", "pending")
    .select("id");
  if (superseded.error) throw fail("update older proofs", superseded.error);
  for (const old of superseded.data) {
    await adminDb
      .from("proof_events")
      .insert({ proof_id: old.id, order_id: orderId, action: "superseded", actor_id: actorId });
  }

  const inserted = await adminDb
    .from("proofs")
    .insert({
      order_id: orderId,
      order_item_id: line.id,
      version,
      image_path: imagePath,
      design_document: line.design_document,
      created_by: actorId,
    })
    .select("id")
    .single();
  if (inserted.error) throw fail("save the proof", inserted.error);

  await adminDb.from("proof_events").insert({
    proof_id: inserted.data.id,
    order_id: orderId,
    action: "created",
    actor_id: actorId,
  });

  if (line.orders.status !== "proof") {
    await adminDb.from("orders").update({ status: "proof" }).eq("id", orderId);
    await adminDb.from("order_status_history").insert({
      order_id: orderId,
      from_status: line.orders.status,
      to_status: "proof",
      changed_by: actorId,
      note: `Proof v${version} sent for line ${lineNo}`,
    });
  }
  return { proofId: inserted.data.id, version };
}

/**
 * Customer approves or asks for changes. Runs as the CUSTOMER (userDb) through the
 * decide_proof() DB function, which checks ownership and that the proof is pending.
 */
export async function decideProof(
  userDb: Db,
  proofId: string,
  approve: boolean,
  comment: string | undefined,
): Promise<ProofStatus> {
  const { data, error } = await userDb.rpc("decide_proof", {
    p_proof_id: proofId,
    p_approve: approve,
    p_comment: comment ?? "",
  });
  if (error) {
    if (error.code === "P0002" || error.code === "42501")
      throw new ProofNotFoundError("Proof not found");
    if (error.code === "P0001") throw new ProofConflictError("This proof has already been decided");
    if (error.code === "22023") throw new ArtworkRejectedError("Tell us what should change");
    throw fail("record your decision", error);
  }
  return data;
}

/**
 * After asking for changes, the customer fixes their saved design and submits it.
 * The server re-checks it (same print size as paid for, full preflight with real
 * fonts), replaces the line's artwork snapshot and creates the next proof version.
 */
export async function submitUpdatedArtwork(
  userDb: Db,
  adminDb: Db,
  customerId: string,
  orderId: string,
  lineNo: number,
): Promise<{ proofId: string; version: number }> {
  const line = await loadLine(userDb, orderId, lineNo); // RLS: own orders only
  if (line.orders.user_id !== customerId) throw new ProofNotFoundError("Order line not found");

  const { data: latest, error } = await userDb
    .from("proofs")
    .select("status")
    .eq("order_item_id", line.id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw fail("load proofs", error);
  if (latest?.status !== "changes_requested") {
    throw new ProofConflictError("You can update the artwork after asking for changes on a proof");
  }
  if (!line.design_id) throw new ArtworkRejectedError("The original design was deleted");

  const design = await findDesignById(userDb, line.design_id);
  if (!design) throw new ArtworkRejectedError("The original design was deleted");

  const snapshot = designDocumentSchema.parse(line.design_document).canvas;
  const c = design.document.canvas;
  if (
    c.widthMm !== snapshot.widthMm ||
    c.heightMm !== snapshot.heightMm ||
    c.bleedMm !== snapshot.bleedMm ||
    c.safeMarginMm !== snapshot.safeMarginMm
  ) {
    throw new ArtworkRejectedError(
      `The design is ${c.widthMm}×${c.heightMm} mm but this order is for ${snapshot.widthMm}×${snapshot.heightMm} mm`,
    );
  }

  const spec = line.products ? printSpecSchema.parse(line.products.print_spec) : null;
  const issues = validateDesign(design.document, {
    printArea: snapshot,
    measure: await loadServerMeasure(),
    minDpi: spec?.dpi ?? 300,
  });
  if (hasBlockingIssues(issues)) {
    throw new ArtworkRejectedError("Fix the errors in your design first", issues);
  }

  // A CSV is already uploaded for this line: every row must still work with the new artwork.
  const { data: dataSet } = await adminDb
    .from("variable_data_sets")
    .select("columns, rows")
    .eq("order_item_id", line.id)
    .maybeSingle();
  if (dataSet) {
    const problems = checkVariableData(
      design.document,
      { columns: dataSet.columns, rows: dataSet.rows as Record<string, string>[] },
      await loadServerMeasure(),
    );
    if (problems.length > 0) {
      throw new VariableDataRejectedError(
        "Your uploaded CSV doesn't work with the updated design. Fix the design or upload a new CSV.",
        problems,
      );
    }
  }

  const { error: updateError } = await adminDb
    .from("order_items")
    .update({ design_document: design.document as unknown as Json })
    .eq("id", line.id);
  if (updateError) throw fail("update the artwork", updateError);

  return createProof(adminDb, customerId, orderId, lineNo);
}
