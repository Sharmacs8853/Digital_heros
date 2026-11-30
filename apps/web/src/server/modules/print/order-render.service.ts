import "server-only";
import { designDocumentSchema, printFileName, printSpecSchema } from "@dh/core";
import type { Db } from "@/server/shared/db";
import { renderDesignFiles, type ImageLoader, type RenderedFiles } from "./render.service";

const ASSETS_BUCKET = "design-assets";

/** Loads customer artwork from the private design-assets bucket (service role). */
export function storageImageLoader(adminDb: Db): ImageLoader {
  return async (assetPath) => {
    const { data: blob, error } = await adminDb.storage.from(ASSETS_BUCKET).download(assetPath);
    if (error || !blob) {
      console.error("Artwork image missing", assetPath, error?.message);
      return null;
    }
    return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: blob.type || "image/png" };
  };
}

/** Order line not found, or not visible to the caller (→ 404). */
export class OrderLineNotFoundError extends Error {
  override name = "OrderLineNotFoundError";
}

export type RenderedOrderLine = RenderedFiles & {
  fileName: (ext: "pdf" | "png") => string;
};

/**
 * Render one order line from its SNAPSHOT (the design as it was paid for — later
 * edits to the saved design never change what gets printed).
 * `db` decides visibility (RLS); `adminDb` loads the artwork files from storage.
 */
export async function renderOrderLine(
  db: Db,
  adminDb: Db,
  orderId: string,
  lineNo: number,
): Promise<RenderedOrderLine> {
  const { data, error } = await db
    .from("order_items")
    .select(
      "line_no, product_slug, design_document, orders!inner ( id, order_number, paid_at, created_at ), products ( print_spec )",
    )
    .eq("order_id", orderId)
    .eq("line_no", lineNo)
    .maybeSingle();
  if (error) throw new Error(`Failed to load order line: ${error.message}`, { cause: error });
  if (!data || !data.products) throw new OrderLineNotFoundError("Order line not found");

  const doc = designDocumentSchema.parse(data.design_document);
  const spec = printSpecSchema.parse(data.products.print_spec);
  const order = data.orders;

  const loadImage = storageImageLoader(adminDb);

  const fileName = (ext: "pdf" | "png") =>
    printFileName({
      orderNumber: order.order_number,
      productSlug: data.product_slug,
      paidAt: order.paid_at ?? order.created_at,
      lineNo: data.line_no,
      ext,
    });

  const files = await renderDesignFiles(doc, {
    dpi: spec.dpi,
    loadImage,
    title: fileName("pdf").replace(/\.pdf$/, ""),
  });
  return { ...files, fileName };
}
