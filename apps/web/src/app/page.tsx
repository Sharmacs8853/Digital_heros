import { Suspense } from "react";
import { connection } from "next/server";
import { formatMoney, money } from "@dh/core";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/atoms";
import { createPublicDb } from "@/server/shared/db";
import {
  CatalogUnavailableError,
  listDivisionsWithProducts,
  type CatalogDivision,
} from "@/server/modules/catalog";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-5 py-16">
      {/* Static: part of the prerendered shell, shows instantly */}
      <header className="flex flex-col gap-4">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-muted uppercase">
          Digital Heroes · Web-to-print
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-6xl">
          Custom print, made properly.
        </h1>
        <p className="max-w-xl text-ink-muted">
          Configure, design, proof and order — with an instant price from{" "}
          <span className="font-mono text-ink">{formatMoney(money(2207, "INR"))}</span> per unit.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/signup" className={buttonVariants()}>
            Start an order
          </Link>
          <Button variant="secondary" disabled title="Gallery arrives in Phase 2">
            See our work
          </Button>
        </div>
      </header>

      {/* Dynamic: streamed from Supabase on every request */}
      <Suspense fallback={<DivisionGridSkeleton />}>
        <DivisionGrid />
      </Suspense>
    </main>
  );
}

/**
 * Fresh read on every request so DB edits are visible immediately while we test.
 * TODO(phase-2): switch to `use cache` + cacheTag("catalog") once admin edits call revalidateTag.
 */
async function DivisionGrid() {
  await connection(); // mark as request-time before touching env or the network

  let divisions: CatalogDivision[];
  try {
    divisions = await listDivisionsWithProducts(createPublicDb());
  } catch (error) {
    if (error instanceof CatalogUnavailableError) {
      console.error(error);
      return <CatalogError />;
    }
    throw error;
  }

  if (divisions.length === 0) {
    return (
      <p className="rounded-card border border-line bg-paper-raised p-6 text-ink-muted">
        No product ranges are available yet.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {divisions.map((division) => (
        <li
          key={division.slug}
          className="flex min-h-44 flex-col justify-between gap-4 rounded-card border border-line bg-paper-raised p-5 transition-colors duration-(--duration-base) hover:border-ink"
        >
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-lg font-semibold">{division.name}</h2>
            {division.tagline && <p className="text-sm text-ink-muted">{division.tagline}</p>}
          </div>
          <ul className="flex flex-col gap-1 border-t border-line pt-3">
            {division.products.map((product) => (
              <li key={product.slug}>
                <Link
                  href={`/products/${product.slug}`}
                  className="group flex items-center justify-between text-sm"
                >
                  <span className="underline-offset-4 group-hover:underline">{product.name}</span>
                  <span className="font-mono text-[11px] text-accent">Configure →</span>
                </Link>
              </li>
            ))}
            {division.products.length === 0 && (
              <li className="text-sm text-ink-muted">Coming soon</li>
            )}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function DivisionGridSkeleton() {
  return (
    <ul aria-busy="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="min-h-44 animate-pulse rounded-card border border-line bg-line/40" />
      ))}
    </ul>
  );
}

function CatalogError() {
  return (
    <div role="alert" className="rounded-card border border-danger/40 bg-danger/5 p-6">
      <p className="font-medium text-danger">We couldn’t load the product ranges.</p>
      <p className="text-sm text-ink-muted">Please refresh in a moment.</p>
    </div>
  );
}
