import type { Enums } from "../db/database.types";

/** PRD §11 pipeline, in order. "quote" = checkout started, not paid yet. */
export type OrderStatus = Enums<"order_status">;

export const ORDER_PIPELINE: readonly OrderStatus[] = [
  "quote",
  "order",
  "artwork",
  "proof",
  "production",
  "completed",
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  quote: "Awaiting payment",
  order: "Paid",
  artwork: "Artwork check",
  proof: "Proof",
  production: "In production",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** Human order reference shown to customers and staff: 1001 → "DH-001001". */
export function formatOrderNumber(orderNumber: number): string {
  return `DH-${String(orderNumber).padStart(6, "0")}`;
}

/**
 * Production file name, PRD §7: OrderID_ProductType_Date_Output
 *   DH-001001_custom-stickers_20261128_L1.pdf
 * Output = the order line ("L1"), plus the CSV row for variable data ("L1-R0042").
 * The date is the order's paid date in UTC, so names never change once created.
 */
export function printFileName(parts: {
  orderNumber: number;
  productSlug: string;
  paidAt: string | Date;
  lineNo: number;
  row?: number;
  ext: "pdf" | "png" | "zip";
}): string {
  const date = new Date(parts.paidAt).toISOString().slice(0, 10).replace(/-/g, "");
  const slug = parts.productSlug.replace(/[^a-z0-9-]/g, "");
  const output =
    parts.row === undefined
      ? `L${parts.lineNo}`
      : `L${parts.lineNo}-R${String(parts.row).padStart(4, "0")}`;
  return `${formatOrderNumber(parts.orderNumber)}_${slug}_${date}_${output}.${parts.ext}`;
}

/** Orders the customer should see in their history (not abandoned checkouts). */
export const isPlacedOrder = (status: OrderStatus) => status !== "quote" && status !== "cancelled";
