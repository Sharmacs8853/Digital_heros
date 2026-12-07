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
import Image from "next/image";
import { Alert, Badge, buttonVariants } from "@/components/atoms";
import { PageHero } from "@/components/templates";
import { productPhoto } from "@/features/marketing";
import { OrderProgress, PaymentPendingRefresher } from "@/features/orders";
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
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<div className="h-80 animate-pulse bg-ink/90" />}>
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

  const heading = paid ? (
    <>
      Thank you — your order is <span className="scribble">confirmed.</span>
    </>
  ) : order.status === "cancelled" ? (
    "Order cancelled"
  ) : (
    <>
      Almost <span className="scribble">there.</span>
    </>
  );

  return (
    <>
      <PageHero
        image={order.lines[0] ? productPhoto(order.lines[0].productSlug) : undefined}
        eyebrow={`Order ${formatOrderNumber(order.orderNumber)}`}
        title={heading}
        aside={
          <div className="flex flex-col items-start gap-2 rounded-[1.25rem] border border-paper/15 bg-paper/10 p-5 backdrop-blur lg:items-end">
            <Badge tone={paid ? "success" : "neutral"}>{ORDER_STATUS_LABELS[order.status]}</Badge>
            <p className="font-display text-4xl font-semibold">{fmt(order.totalMinor)}</p>
            <p className="font-mono text-[11px] text-paper/60">
              {order.lines.length} {order.lines.length === 1 ? "item" : "items"} · GST included
            </p>
          </div>
        }
      >
        {order.status !== "cancelled" && (
          <div className="rounded-[1.25rem] border border-paper/10 bg-paper/5 px-4 pt-5 pb-4 backdrop-blur">
            <OrderProgress status={order.status} variant="steps" />
          </div>
        )}
      </PageHero>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-12 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-8">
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

          {paid && (
            <section className="flex flex-col gap-4" aria-labelledby="proofs-heading">
              <h2 id="proofs-heading" className="font-display text-3xl font-semibold">
                Proofs
              </h2>
              {order.lines.map((line) => (
                <div
                  key={line.id}
                  className="flex flex-col gap-4 rounded-[1.25rem] border border-line bg-paper-raised p-6 shadow-[0_24px_48px_-36px_rgba(22,24,15,0.5)]"
                >
                  <p className="font-display text-xl font-semibold">
                    <span className="mr-2 font-mono text-xs font-normal text-accent">
                      L{line.lineNo}
                    </span>
                    {line.designName}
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
        </div>

        <aside className="flex h-fit flex-col gap-4 lg:sticky lg:top-24">
          <section className="flex flex-col gap-4 rounded-[1.25rem] border border-line bg-paper-raised p-5 shadow-[0_24px_48px_-36px_rgba(22,24,15,0.5)]">
            <h2 className="font-display text-2xl font-semibold">Order summary</h2>
            <ul className="flex flex-col divide-y divide-line">
              {order.lines.map((line) => (
                <li key={line.lineNo} className="flex items-center gap-3 py-3 first:pt-0">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-ink">
                    <Image
                      src={productPhoto(line.productSlug)}
                      alt=""
                      fill
                      placeholder="blur"
                      sizes="56px"
                      className="object-cover"
                    />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-medium">{line.designName}</span>
                    <span className="text-xs text-ink-muted">
                      {line.productName} · {line.quantity} units
                      {line.breakdown.selections.length > 0 &&
                        ` · ${line.breakdown.selections.map((s) => s.valueLabel).join(", ")}`}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-sm">{fmt(line.totalMinor)}</span>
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
          <div className="flex flex-wrap gap-3">
            <Link href="/account" className={buttonVariants({ variant: "secondary" })}>
              ← My orders
            </Link>
            {order.status === "quote" && (
              <Link href="/cart" className={buttonVariants({ variant: "ghost" })}>
                Back to cart
              </Link>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
