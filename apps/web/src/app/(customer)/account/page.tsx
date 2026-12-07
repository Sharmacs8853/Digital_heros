import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { formatMoney, formatOrderNumber, isPlacedOrder, money, type CurrencyCode } from "@dh/core";
import { Badge, buttonVariants } from "@/components/atoms";
import { PageHero } from "@/components/templates";
import { PHOTOS, productPhoto } from "@/features/marketing";
import { OrderProgress } from "@/features/orders";
import { signOut } from "@/server/modules/auth";
import { listDesigns } from "@/server/modules/designs";
import { listOrders } from "@/server/modules/orders";
import { requireUser } from "@/server/shared/auth";
import { createServerDb } from "@/server/shared/supabase-server";

export const metadata: Metadata = { title: "My account" };

/** PRD §10 customer dashboard: profile, orders + status, saved designs. */
export default function AccountPage() {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  // Authorization happens here, not only in proxy.ts.
  const user = await requireUser("/account");
  const db = await createServerDb();
  const [allOrders, designs] = await Promise.all([listOrders(db), listDesigns(db)]);
  const orders = allOrders.filter((o) => isPlacedOrder(o.status));

  const currency = (orders[0]?.currency ?? "INR") as CurrencyCode;
  const spent = orders.reduce((sum, o) => sum + o.totalMinor, 0);
  const inProgress = orders.filter((o) => o.status !== "completed").length;
  const firstName = user.fullName?.split(" ")[0] ?? "there";
  const initials = (user.fullName ?? user.email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

  const stats: [string, ReactNode][] = [
    ["Orders placed", orders.length],
    ["In progress", inProgress],
    ["Saved designs", designs.length],
    ["Total spent", formatMoney(money(spent, currency))],
  ];

  return (
    <>
      <PageHero
        overlap
        image={PHOTOS.mtb}
        eyebrow="My account"
        title={
          <>
            Hello, <span className="scribble">{firstName}.</span>
          </>
        }
        description="Your orders, proofs and saved designs — all in one place."
        aside={
          <div className="flex items-center gap-4 rounded-[1.25rem] border border-paper/15 bg-paper/10 p-4 pr-5 backdrop-blur">
            <span className="flex size-14 items-center justify-center rounded-full bg-accent font-display text-2xl font-bold text-accent-ink">
              {initials}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="truncate font-medium">{user.fullName ?? "—"}</p>
              <p className="truncate font-mono text-xs text-paper/60">{user.email}</p>
              <div className="flex items-center gap-2">
                <Badge tone={user.role === "admin" ? "accent" : "neutral"}>{user.role}</Badge>
                <form action={signOut}>
                  <button
                    type="submit"
                    className="text-xs text-paper/70 underline-offset-4 hover:text-paper hover:underline"
                  >
                    Log out
                  </button>
                </form>
              </div>
            </div>
          </div>
        }
      />

      <div className="relative z-10 mx-auto -mt-16 grid w-full max-w-6xl grid-cols-2 gap-3 px-5 lg:grid-cols-4">
        {stats.map(([label, value], i) => (
          <div
            key={label}
            className="animate-fade-up rounded-[1.25rem] border border-line bg-paper-raised p-5 shadow-[0_24px_48px_-30px_rgba(22,24,15,0.55)]"
            style={{ "--i": i + 2 } as React.CSSProperties}
          >
            <p className="font-mono text-[10px] tracking-[0.2em] text-ink-muted uppercase">
              {label}
            </p>
            <p className="mt-2 font-display text-4xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-14 lg:grid-cols-[1.3fr_1fr]">
        <section aria-labelledby="orders-heading" className="flex flex-col gap-4">
          <SectionTitle id="orders-heading" title="My orders" />
          {orders.length === 0 ? (
            <EmptyState
              text="No orders yet — your first one is a few clicks away."
              href="/#products"
              cta="Browse products"
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {orders.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/orders/${order.id}`}
                    className="group flex flex-col gap-4 rounded-[1.25rem] border border-line bg-paper-raised p-5 transition-all duration-(--duration-base) ease-out-soft hover:-translate-y-0.5 hover:border-ink hover:shadow-[0_20px_40px_-28px_rgba(22,24,15,0.5)]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-mono text-sm font-semibold">
                          {formatOrderNumber(order.orderNumber)}
                        </span>
                        <span className="text-sm text-ink-muted">
                          {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(
                            new Date(order.paidAt ?? order.createdAt),
                          )}{" "}
                          · {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                        </span>
                      </div>
                      <span className="font-display text-2xl font-semibold">
                        {formatMoney(money(order.totalMinor, order.currency as CurrencyCode))}
                      </span>
                    </div>
                    <OrderProgress status={order.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="designs-heading" className="flex flex-col gap-4">
          <SectionTitle id="designs-heading" title="Saved designs" />
          {designs.length === 0 ? (
            <EmptyState
              text="No saved designs yet. Pick a product and choose “Design your artwork”."
              href="/#products"
              cta="Start designing"
            />
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {designs.map((design) => (
                <li key={design.id}>
                  <Link
                    href={`/products/${design.productSlug}/design?design=${design.id}`}
                    className="group relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-[1.25rem] bg-ink p-4 text-paper"
                  >
                    <Image
                      src={productPhoto(design.productSlug)}
                      alt=""
                      fill
                      placeholder="blur"
                      sizes="(min-width: 1024px) 18vw, 45vw"
                      className="-z-20 object-cover transition-transform duration-[1200ms] ease-out-soft group-hover:scale-110"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 bg-linear-to-t from-ink via-ink/60 to-ink/0"
                    />
                    <p className="font-display text-xl leading-tight font-semibold">
                      {design.name}
                    </p>
                    <p className="mt-0.5 text-xs text-paper/70">
                      {design.productName}
                      {design.config.widthMm &&
                        design.config.heightMm &&
                        ` · ${design.config.widthMm}×${design.config.heightMm} mm`}
                    </p>
                    <span className="mt-2 text-xs font-medium text-accent transition-transform duration-(--duration-base) group-hover:translate-x-1">
                      Open →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function SectionTitle({ id, title }: { id: string; title: string }) {
  return (
    <h2 id={id} className="font-display text-3xl font-semibold">
      {title}
    </h2>
  );
}

function EmptyState({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-[1.25rem] border border-dashed border-line bg-paper-raised p-6">
      <p className="text-sm text-ink-muted">{text}</p>
      <Link href={href} className={buttonVariants({ size: "sm" })}>
        {cta}
      </Link>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col">
      <div className="h-72 animate-pulse bg-ink/90" />
      <div className="mx-auto -mt-16 grid w-full max-w-6xl grid-cols-2 gap-3 px-5 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-[1.25rem] bg-line/60" />
        ))}
      </div>
    </div>
  );
}
