import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { assetPaths, fromDesignSearch, InvalidConfigurationError, toDesignSearch } from "@dh/core";
import { Alert, buttonVariants } from "@/components/atoms";
import { DesignEditor } from "@/features/designer";
import { requireUser } from "@/server/shared/auth";
import { createPublicDb } from "@/server/shared/db";
import { createServerDb } from "@/server/shared/supabase-server";
import {
  findDesignById,
  resolveDesignContext,
  signAssetUrls,
  type SavedDesign,
} from "@/server/modules/designs";

export const metadata: Metadata = { title: "Design your artwork" };

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

/**
 * Two ways in:
 *   ?design=<id>           reopen a saved design (its stored config wins)
 *   ?w=…&h=…&o.<group>=…   start a new design for that configuration
 */
async function Designer({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { slug } = await params;
  if (!SLUG_PATTERN.test(slug)) notFound();
  const query = await searchParams;
  const designParam = typeof query.design === "string" ? query.design : null;
  const link = fromDesignSearch(query);
  const productHref = `/products/${slug}`;

  // ADR-007: designing needs an account (designs, proofs and reorders belong to it).
  const returnTo = designParam
    ? `/products/${slug}/design?design=${encodeURIComponent(designParam)}`
    : `/products/${slug}/design?${toDesignSearch(link)}`;
  const user = await requireUser(returnTo);

  const userDb = await createServerDb();
  let saved: SavedDesign | null = null;
  if (designParam) {
    if (!UUID.test(designParam)) notFound();
    saved = await findDesignById(userDb, designParam); // RLS: own designs only
    if (!saved || saved.productSlug !== slug) notFound();
  }

  // Re-validate the configuration (from the saved design or the URL) and derive the
  // print area on the server. Never trust the query string.
  let ctx;
  try {
    ctx = await resolveDesignContext(createPublicDb(), slug, saved?.config ?? link);
  } catch (error) {
    if (!(error instanceof InvalidConfigurationError)) throw error;
    return <Problem backHref={productHref} message={error.issues[0]?.message ?? "Unavailable"} />;
  }

  const assetUrls = saved ? await signAssetUrls(userDb, assetPaths(saved.document)) : {};
  const sizeKey = `${ctx.printArea.widthMm}x${ctx.printArea.heightMm}`;
  const optionKey = Object.values(ctx.config.options).join("-");

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-muted uppercase">
          Designer · {ctx.product.divisionName}
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight">{ctx.product.name}</h1>
      </header>
      <DesignEditor
        productSlug={slug}
        productName={ctx.product.name}
        config={ctx.config}
        printArea={ctx.printArea}
        minDpi={ctx.product.printSpec.dpi}
        design={saved ? { id: saved.id, name: saved.name, document: saved.document } : null}
        assetUrls={assetUrls}
        draftKey={`dh:draft:${user.id}:${slug}:${sizeKey}:${optionKey}`}
        initialQuantity={initialQuantity(query.q, ctx.product.qtyRules.min)}
        minQuantity={ctx.product.qtyRules.min}
        backHref={`${productHref}`}
      />
    </>
  );
}

/** Quantity carried over from the product page (?q=); the cart API re-validates it. */
function initialQuantity(raw: string | string[] | undefined, min: number): number {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isSafeInteger(value) && value >= min ? value : min;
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
