import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { formatMoney, money, type CartTotals } from "@dh/core";
import { Alert, buttonVariants } from "@/components/atoms";
import { CartLineControls, CheckoutButton } from "@/features/cart";
import { requireUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { createServerDb } from "@/server/shared/supabase-server";
import { getCart, type CartLine } from "@/server/modules/cart";

export const metadata: Metadata = { title: "Your cart" };

export default function CartPage({ searchParams }: PageProps<"/cart">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight">Your cart</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-line/40" />}>
        <CartContents searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function CartContents({ searchParams }: Pick<PageProps<"/cart">, "searchParams">) {
  await requireUser("/cart");
  const { checkout } = await searchParams;
  const cart = await getCart(await createServerDb(), createPublicDb());
  const cancelled = checkout === "cancelled" && (
    <Alert tone="info">Payment was cancelled — nothing was charged. Your cart is unchanged.</Alert>
  );

  if (cart.lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-card border border-line bg-paper-raised p-6">
        <p className="text-ink-muted">Your cart is empty.</p>
        <Link href="/" className={buttonVariants()}>
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      {cancelled && <div className="lg:col-span-2">{cancelled}</div>}
      <ul className="flex flex-col divide-y divide-line rounded-card border border-line bg-paper-raised">
        {cart.lines.map((line) => (
          <CartLineRow key={line.id} line={line} />
        ))}
      </ul>
      <aside className="flex h-fit flex-col gap-4 rounded-card border border-line bg-paper-raised p-5 lg:sticky lg:top-6">
        {cart.totals && <Totals totals={cart.totals} />}
        {!cart.canCheckout && (
          <Alert tone="info">Fix or remove the highlighted items to check out.</Alert>
        )}
        <CheckoutButton disabled={!cart.canCheckout} />
        <p className="text-xs text-ink-muted">
          Prices are calculated live and confirmed again at payment — no surprises. Payment is
          handled securely by Stripe.
        </p>
      </aside>
    </div>
  );
}

function CartLineRow({ line }: { line: CartLine }) {
  const b = line.breakdown;
  const fmt = (minor: number) => (b ? formatMoney(money(minor, b.currency)) : "—");
  const size =
    line.config?.widthMm && line.config.heightMm
      ? `${line.config.widthMm} × ${line.config.heightMm} mm`
      : null;
  const options = b?.selections.map((s) => s.valueLabel) ?? [];

  return (
    <li className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col gap-1">
        <p className="font-medium">{line.designName}</p>
        <p className="text-sm text-ink-muted">
          {[line.productName ?? "Unavailable product", size, ...options]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {line.productSlug && (
          <Link
            href={`/products/${line.productSlug}/design?design=${line.designId}`}
            className="text-sm text-accent underline-offset-4 hover:underline"
          >
            Edit design
          </Link>
        )}
        {line.problem && (
          <p className="text-sm text-danger" role="alert">
            {line.problem}
          </p>
        )}
      </div>
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <CartLineControls itemId={line.id} quantity={line.quantity} label={line.designName} />
        {b && (
          <div className="text-right">
            <p className="font-mono font-medium">{fmt(b.total)}</p>
            <p className="font-mono text-xs text-ink-muted">
              {fmt(b.unitGross)} each
              {b.discount && ` · ${b.discount.bps / 100}% volume discount`}
            </p>
          </div>
        )}
      </div>
    </li>
  );
}

function Totals({ totals: t }: { totals: CartTotals }) {
  const fmt = (minor: number) => formatMoney(money(minor, t.currency));
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
      <dt className="text-ink-muted">Subtotal</dt>
      <dd className="text-right font-mono">{fmt(t.subtotalNet)}</dd>
      {t.discount > 0 && (
        <>
          <dt className="text-success">Volume discounts</dt>
          <dd className="text-right font-mono text-success">−{fmt(t.discount)}</dd>
        </>
      )}
      {t.setupFees > 0 && (
        <>
          <dt className="text-ink-muted">Setup fees</dt>
          <dd className="text-right font-mono">{fmt(t.setupFees)}</dd>
        </>
      )}
      <dt className="text-ink-muted">Tax</dt>
      <dd className="text-right font-mono">{fmt(t.tax)}</dd>
      <div className="col-span-2 mt-1 flex justify-between border-t border-line pt-2 font-medium">
        <dt>Total</dt>
        <dd className="font-mono">{fmt(t.total)}</dd>
      </div>
    </dl>
  );
}
