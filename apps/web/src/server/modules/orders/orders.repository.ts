import "server-only";
import {
  designDocumentSchema,
  extractFields,
  type CartTotals,
  type Enums,
  type Json,
  type OrderStatus,
  type PriceBreakdown,
  type ProofStatus,
} from "@dh/core";
import type { Db } from "@/server/shared/db";
import { OrdersUnavailableError } from "./orders.errors";

const fail = (what: string, error: { message: string }) =>
  new OrdersUnavailableError(`Failed to ${what}: ${error.message}`, { cause: error });

export type NewOrderItem = {
  designId: string;
  productId: string;
  productSlug: string;
  productName: string;
  designName: string;
  quantity: number;
  config: unknown;
  designDocument: unknown;
  breakdown: PriceBreakdown;
};

/**
 * Creates the order and its snapshot lines with the SERVICE-ROLE client (customers
 * have no insert rights on orders). If the lines fail, the order is removed again.
 */
export async function insertOrder(
  adminDb: Db,
  order: { userId: string; email: string; totals: CartTotals; items: NewOrderItem[] },
): Promise<{ id: string; orderNumber: number }> {
  const t = order.totals;
  const { data, error } = await adminDb
    .from("orders")
    .insert({
      user_id: order.userId,
      customer_email: order.email,
      currency: t.currency,
      subtotal_net_minor: t.subtotalNet,
      discount_minor: t.discount,
      setup_fees_minor: t.setupFees,
      net_minor: t.net,
      tax_minor: t.tax,
      total_minor: t.total,
    })
    .select("id, order_number")
    .single();
  if (error) throw fail("create the order", error);

  const { error: itemsError } = await adminDb.from("order_items").insert(
    order.items.map((item, i) => ({
      order_id: data.id,
      line_no: i + 1,
      design_id: item.designId,
      product_id: item.productId,
      product_slug: item.productSlug,
      product_name: item.productName,
      design_name: item.designName,
      quantity: item.quantity,
      config: item.config as Json,
      design_document: item.designDocument as Json,
      breakdown: item.breakdown as unknown as Json,
      pricing_version: item.breakdown.pricingVersion,
      total_minor: item.breakdown.total,
    })),
  );
  if (itemsError) {
    await adminDb.from("orders").delete().eq("id", data.id);
    throw fail("save the order lines", itemsError);
  }

  await adminDb
    .from("order_status_history")
    .insert({ order_id: data.id, to_status: "quote", note: "Checkout started" });

  return { id: data.id, orderNumber: data.order_number };
}

export async function attachCheckoutSession(adminDb: Db, orderId: string, sessionId: string) {
  const { error } = await adminDb
    .from("orders")
    .update({ stripe_checkout_session_id: sessionId })
    .eq("id", orderId);
  if (error) throw fail("link the payment", error);
}

/** quote → cancelled (abandoned or expired checkout). No-op for paid orders. */
export async function cancelUnpaidOrder(adminDb: Db, sessionId: string, note: string) {
  const { data, error } = await adminDb
    .from("orders")
    .update({ status: "cancelled" })
    .eq("stripe_checkout_session_id", sessionId)
    .eq("status", "quote")
    .select("id");
  if (error) throw fail("cancel the order", error);
  for (const row of data) {
    await adminDb
      .from("order_status_history")
      .insert({ order_id: row.id, from_status: "quote", to_status: "cancelled", note });
  }
}

export type OrderSummary = {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  currency: string;
  totalMinor: number;
  createdAt: string;
  paidAt: string | null;
  itemCount: number;
};

export type OrderLine = {
  id: string;
  /** {{fields}} the artwork uses; non-empty = this line needs a CSV (variable data). */
  variableFields: string[];
  lineNo: number;
  productName: string;
  productSlug: string;
  designId: string | null;
  designName: string;
  quantity: number;
  totalMinor: number;
  breakdown: PriceBreakdown;
};

export type OrderDetail = OrderSummary & {
  stripeCheckoutSessionId: string | null;
  subtotalNetMinor: number;
  discountMinor: number;
  setupFeesMinor: number;
  taxMinor: number;
  lines: OrderLine[];
};

const SUMMARY_COLUMNS =
  "id, order_number, status, currency, total_minor, created_at, paid_at, order_items ( count )";

/** RLS: the caller's own orders (admins: all). */
export async function listOrders(db: Db, limit = 50): Promise<OrderSummary[]> {
  const { data, error } = await db
    .from("orders")
    .select(SUMMARY_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw fail("load orders", error);
  return data.map(toSummary);
}

export async function findOrder(db: Db, id: string): Promise<OrderDetail | null> {
  const { data, error } = await db
    .from("orders")
    .select(
      `${SUMMARY_COLUMNS}, stripe_checkout_session_id, subtotal_net_minor, discount_minor,
       setup_fees_minor, tax_minor,
       lines:order_items ( id, design_document, line_no, product_name, product_slug, design_id, design_name,
                           quantity, total_minor, breakdown )`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw fail("load the order", error);
  if (!data) return null;

  return {
    ...toSummary(data),
    stripeCheckoutSessionId: data.stripe_checkout_session_id,
    subtotalNetMinor: data.subtotal_net_minor,
    discountMinor: data.discount_minor,
    setupFeesMinor: data.setup_fees_minor,
    taxMinor: data.tax_minor,
    lines: [...data.lines]
      .sort((a, b) => a.line_no - b.line_no)
      .map((l) => {
        const doc = designDocumentSchema.safeParse(l.design_document);
        return {
          id: l.id,
          variableFields: doc.success ? extractFields(doc.data) : [],
          lineNo: l.line_no,
          productName: l.product_name,
          productSlug: l.product_slug,
          designId: l.design_id,
          designName: l.design_name,
          quantity: l.quantity,
          totalMinor: l.total_minor,
          breakdown: l.breakdown as unknown as PriceBreakdown,
        };
      }),
  };
}

export type AdminOrderRow = {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  customerEmail: string;
  currency: string;
  totalMinor: number;
  paidAt: string | null;
  lines: {
    lineNo: number;
    productName: string;
    designName: string;
    quantity: number;
    latestProof: { version: number; status: ProofStatus } | null;
    /** Latest print job for this line, and the files it produced (admins only). */
    printJob: {
      status: Enums<"print_job_status">;
      done: number;
      total: number;
      error: string | null;
    } | null;
    printFiles: {
      id: string;
      rowNo: number | null;
      kind: string;
      fileName: string;
      bytes: number;
    }[];
  }[];
};

/** Paid orders, newest first. Call with an ADMIN's client (RLS returns all orders). */
export async function listPaidOrdersForAdmin(db: Db, limit = 25): Promise<AdminOrderRow[]> {
  const { data, error } = await db
    .from("orders")
    .select(
      "id, order_number, status, customer_email, currency, total_minor, paid_at, order_items ( line_no, product_name, design_name, quantity, proofs ( version, status ), print_jobs ( status, done_rows, total_rows, error, created_at ), print_files ( id, row_no, kind, file_name, bytes ) )",
    )
    .not("status", "in", "(quote,cancelled)")
    .order("paid_at", { ascending: false })
    .limit(limit);
  if (error) throw fail("load orders", error);
  return data.map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    status: o.status,
    customerEmail: o.customer_email,
    currency: o.currency,
    totalMinor: o.total_minor,
    paidAt: o.paid_at,
    lines: [...o.order_items]
      .sort((a, b) => a.line_no - b.line_no)
      .map((l) => ({
        lineNo: l.line_no,
        productName: l.product_name,
        designName: l.design_name,
        quantity: l.quantity,
        latestProof:
          [...l.proofs]
            .sort((a, b) => b.version - a.version)
            .map((p) => ({ version: p.version, status: p.status }))[0] ?? null,
        printJob:
          [...l.print_jobs]
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .map((j) => ({
              status: j.status,
              done: j.done_rows,
              total: j.total_rows,
              error: j.error,
            }))[0] ?? null,
        printFiles: [...l.print_files]
          .sort((a, b) => (a.row_no ?? 0) - (b.row_no ?? 0) || a.kind.localeCompare(b.kind))
          .map((f) => ({
            id: f.id,
            rowNo: f.row_no,
            kind: f.kind,
            fileName: f.file_name,
            bytes: f.bytes,
          })),
      })),
  }));
}

function toSummary(row: {
  id: string;
  order_number: number;
  status: OrderStatus;
  currency: string;
  total_minor: number;
  created_at: string;
  paid_at: string | null;
  order_items: { count: number }[];
}): OrderSummary {
  return {
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    currency: row.currency,
    totalMinor: row.total_minor,
    createdAt: row.created_at,
    paidAt: row.paid_at,
    itemCount: row.order_items[0]?.count ?? 0,
  };
}
