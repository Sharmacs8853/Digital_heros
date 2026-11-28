import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  calculatePrice,
  fromDesignSearch,
  InvalidConfigurationError,
  resolvePrintArea,
  toDesignSearch,
} from "@dh/core";
import { Alert, buttonVariants } from "@/components/atoms";
import { DesignEditor } from "@/features/designer";
import { requireUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { findProductBySlug } from "@/server/modules/pricing";

export const metadata: Metadata = { title: "Design your artwork" };

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

type Props = PageProps<"/products/[slug]/design">;

export default function DesignPage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-5 py-8">
      <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-card bg-line/40" />}>
        <Designer params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Designer({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { slug } = await params;
  if (!SLUG_PATTERN.test(slug)) notFound();
  const link = fromDesignSearch(await searchParams);
  const productHref = `/products/${slug}`;

  // ADR-007: designing needs an account (designs, proofs and reorders belong to it).
  const user = await requireUser(`/products/${slug}/design?${toDesignSearch(link)}`);

  const product = await findProductBySlug(createPublicDb(), slug);
  if (!product) notFound();

  // Re-validate the configuration from the URL with the pricing engine, which also
  // fills in default options. Never trust the query string.
  let options: Record<string, string>;
  try {
    const breakdown = calculatePrice(product, {
      widthMm: link.widthMm,
      heightMm: link.heightMm,
      quantity: product.qtyRules.min,
      options: link.options,
    });
    options = Object.fromEntries(breakdown.selections.map((s) => [s.group, s.value]));
  } catch (error) {
    if (!(error instanceof InvalidConfigurationError)) throw error;
    return (
      <Problem
        backHref={productHref}
        message="This size or option isn’t available. Go back and choose your options again."
      />
    );
  }

  const printArea = resolvePrintArea(product, { ...link, options });
  if (!printArea) {
    return (
      <Problem backHref={productHref} message={`${product.name} can’t be designed online yet.`} />
    );
  }

  const sizeKey = `${printArea.widthMm}x${printArea.heightMm}`;
  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-muted uppercase">
          Designer · {product.divisionName}
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight">{product.name}</h1>
      </header>
      <DesignEditor
        productName={product.name}
        printArea={printArea}
        minDpi={product.printSpec.dpi}
        draftKey={`dh:draft:${user.id}:${slug}:${sizeKey}`}
        backHref={productHref}
      />
    </>
  );
}

function Problem({ message, backHref }: { message: string; backHref: string }) {
  return (
    <div className="flex max-w-xl flex-col items-start gap-4">
      <Alert tone="info">{message}</Alert>
      <Link href={backHref} className={buttonVariants({ variant: "secondary" })}>
        ← Back to the product
      </Link>
    </div>
  );
}
