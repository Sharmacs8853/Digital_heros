import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  formatMoney,
  formatOrderNumber,
  money,
  ORDER_STATUS_LABELS,
  type CurrencyCode,
} from "@dh/core";
import { Alert, Badge, buttonVariants } from "@/components/atoms";
import { PaymentPendingRefresher } from "@/features/orders";
import { ProofReview, VariableDataUpload } from "@/features/proofs";
import { requireUser } from "@/server/shared/auth";
import { createAdminDb } from "@/server/shared/db-admin";
import { getStripe } from "@/server/shared/stripe";
import { createServerDb } from "@/server/shared/supabase-server";
import { confirmBySessionId, findOrder } from "@/server/modules/orders";
import { getOrderProofs, getOrderVariableData } from "@/server/modules/proofs";

export const metadata: Metadata = { title: "Your order" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = PageProps<"/orders/[id]">;

export default function OrderPage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 py-12">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-line/40" />}>
        <OrderDetailView params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function OrderDetailView({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { id } = await params;
  const user = await requireUser(`/orders/${id}`);
  if (!UUID.test(id)) notFound();
  const { session_id: sessionId } = await searchParams;

  const db = await createServerDb();
  let order = await findOrder(db, id); // RLS: own orders only (admins: all)
  if (!order) notFound();

  // Back from Stripe before the webhook arrived? Ask Stripe directly — only for THIS
  // order's own session, and idempotently (the webhook may confirm it too).
  const stripe = getStripe();
  if (
    order.status === "quote" &&
    stripe &&
    typeof sessionId === "string" &&
    sessionId === order.stripeCheckoutSessionId
  ) {
    try {
      const result = await confirmBySessionId(createAdminDb(), stripe, sessionId);
      if (result === "paid") order = (await findOrder(db, id)) ?? order;
    } catch (error) {
      console.error("Could not confirm the checkout session", error);
    }
  }

  const fmt = (minor: number) => formatMoney(money(minor, order.currency as CurrencyCode));
  const paid = order.status !== "quote" && order.status !== "cancelled";
  const [proofs, variableData] = paid
    ? await Promise.all([
        getOrderProofs(db, createAdminDb(), order.id, user.id),
        getOrderVariableData(db, order.id),
      ])
    : [{}, {}];

  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-muted uppercase">
          Order {formatOrderNumber(order.orderNumber)}
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {paid
            ? "Thank you — your order is confirmed"
            : order.status === "cancelled"
              ? "Order cancelled"
              : "Almost there"}
        </h1>
        <div>
          <Badge tone={paid ? "success" : "neutral"}>{ORDER_STATUS_LABELS[order.status]}</Badge>
        </div>
      </header>

      {order.status === "quote" &&
        (typeof sessionId === "string" ? (
          <PaymentPendingRefresher />
        ) : (
          <Alert tone="info">This order hasn’t been paid. Go back to your cart to pay.</Alert>
        ))}
      {order.status === "order" && (
        <Alert tone="success">
          Payment received. Next, our team checks your artwork and sends you a proof to approve.
        </Alert>
      )}

      <section className="flex flex-col gap-4 rounded-card border border-line bg-paper-raised p-5">
        <ul className="flex flex-col divide-y divide-line">
          {order.lines.map((line) => (
            <li
              key={line.lineNo}
              className="flex items-start justify-between gap-4 py-3 first:pt-0"
            >
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">{line.designName}</span>
                <span className="text-sm text-ink-muted">
                  {line.productName} · {line.quantity} units
                  {line.breakdown.selections.length > 0 &&
                    ` · ${line.breakdown.selections.map((s) => s.valueLabel).join(", ")}`}
                </span>
              </div>
              <span className="shrink-0 font-mono">{fmt(line.totalMinor)}</span>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 border-t border-line pt-4 text-sm">
          <dt className="text-ink-muted">Subtotal</dt>
          <dd className="text-right font-mono">{fmt(order.subtotalNetMinor)}</dd>
          {order.discountMinor > 0 && (
            <>
              <dt className="text-success">Volume discounts</dt>
              <dd className="text-right font-mono text-success">−{fmt(order.discountMinor)}</dd>
            </>
          )}
          {order.setupFeesMinor > 0 && (
            <>
              <dt className="text-ink-muted">Setup fees</dt>
              <dd className="text-right font-mono">{fmt(order.setupFeesMinor)}</dd>
            </>
          )}
          <dt className="text-ink-muted">Tax</dt>
          <dd className="text-right font-mono">{fmt(order.taxMinor)}</dd>
          <div className="col-span-2 mt-1 flex justify-between border-t border-line pt-2 font-medium">
            <dt>{paid ? "Paid" : "Total"}</dt>
            <dd className="font-mono">{fmt(order.totalMinor)}</dd>
          </div>
        </dl>
      </section>

      {paid && (
        <section className="flex flex-col gap-4" aria-labelledby="proofs-heading">
          <h2 id="proofs-heading" className="font-display text-xl font-semibold">
            Proofs
          </h2>
          {order.lines.map((line) => (
            <div
              key={line.id}
              className="flex flex-col gap-3 rounded-card border border-line bg-paper-raised p-5"
            >
              <p className="text-sm font-medium">
                L{line.lineNo} · {line.designName}
              </p>
              {line.variableFields.length > 0 && (
                <VariableDataUpload
                  orderId={order.id}
                  lineNo={line.lineNo}
                  fields={line.variableFields}
                  current={variableData[line.id] ?? null}
                  locked={Boolean(proofs[line.id]?.approved)}
                />
              )}
              <ProofReview
                variableRowCount={variableData[line.id]?.rowCount ?? null}
                orderId={order.id}
                lineNo={line.lineNo}
                editHref={
                  line.designId
                    ? `/products/${line.productSlug}/design?design=${line.designId}`
                    : null
                }
                proofs={proofs[line.id] ?? null}
              />
            </div>
          ))}
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <Link href="/account" className={buttonVariants({ variant: "secondary" })}>
          My orders
        </Link>
        {order.status === "quote" && (
          <Link href="/cart" className={buttonVariants({ variant: "ghost" })}>
            Back to cart
          </Link>
        )}
      </div>
    </>
  );
}
