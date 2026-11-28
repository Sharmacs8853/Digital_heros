import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ProductConfigurator } from "@/features/pricing";
import { createPublicDb } from "@/server/shared/db";
import { findProductBySlug } from "@/server/modules/pricing";

export const metadata: Metadata = { title: "Configure your order" };

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 py-12">
      <Link href="/" className="text-sm text-ink-muted hover:text-ink">
        ← All products
      </Link>
      <Suspense fallback={<ConfiguratorSkeleton />}>
        <ProductDetail params={params} />
      </Suspense>
    </main>
  );
}

/**
 * Fresh read per request so admin price edits show immediately while we test.
 * TODO(phase-2): `use cache` + cacheTag(`product:${slug}`) once admin edits revalidate.
 */
async function ProductDetail({ params }: { params: PageProps<"/products/[slug]">["params"] }) {
  const { slug } = await params;
  if (!SLUG_PATTERN.test(slug)) notFound();

  await connection();
  const product = await findProductBySlug(createPublicDb(), slug);
  if (!product) notFound();

  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-muted uppercase">
          {product.divisionName}
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight">{product.name}</h1>
        {product.summary && <p className="max-w-xl text-ink-muted">{product.summary}</p>}
      </header>
      <ProductConfigurator
        product={product}
        loginHref={`/login?next=${encodeURIComponent(`/products/${slug}`)}`}
      />
    </>
  );
}

function ConfiguratorSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-8">
      <div className="h-24 w-2/3 animate-pulse rounded-card bg-line/40" />
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="h-96 animate-pulse rounded-card bg-line/40" />
        <div className="h-72 animate-pulse rounded-card bg-line/40" />
      </div>
    </div>
  );
}
