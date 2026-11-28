import { Suspense } from "react";
import type { Metadata } from "next";
import { formatMoney } from "@dh/core";
import { Badge } from "@/components/atoms";
import { requireAdmin } from "@/server/shared/auth";
import { createServerDb } from "@/server/shared/supabase-server";
import { listProductsForAdmin } from "@/server/modules/catalog";

export const metadata: Metadata = { title: "Admin" };

// Phase 1 admin home: read-only catalogue. Editing pricing arrives in Phase 2.
export default function AdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 py-12">
      <header className="flex flex-col gap-1">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-muted uppercase">Admin</p>
        <h1 className="font-display text-3xl font-bold tracking-tight">Catalogue</h1>
      </header>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-line/40" />}>
        <AdminCatalogue />
      </Suspense>
    </main>
  );
}

async function AdminCatalogue() {
  // Authorization in the page itself: proxy.ts only checks "signed in", not the role.
  const admin = await requireAdmin("/admin");
  const products = await listProductsForAdmin(await createServerDb());

  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm text-ink-muted">
        Signed in as <span className="font-medium text-ink">{admin.fullName ?? admin.email}</span> ·{" "}
        {products.length} products
      </p>
      <div className="overflow-x-auto rounded-card border border-line bg-paper-raised">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs tracking-wide text-ink-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Division</th>
              <th className="px-4 py-3 font-medium">Model</th>
              <th className="px-4 py-3 text-right font-medium">Min / unit</th>
              <th className="px-4 py-3 text-right font-medium">Setup fee</th>
              <th className="px-4 py-3 text-right font-medium">Version</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <div className="font-medium">{product.name}</div>
                  <div className="font-mono text-[11px] text-ink-muted">{product.slug}</div>
                </td>
                <td className="px-4 py-3">{product.divisionName}</td>
                <td className="px-4 py-3 font-mono text-[11px] uppercase">
                  {product.pricingModel.replace("_", " ")}
                </td>
                <td className="px-4 py-3 text-right font-mono">
                  {formatMoney(product.minUnitPrice)}
                </td>
                <td className="px-4 py-3 text-right font-mono">{formatMoney(product.setupFee)}</td>
                <td className="px-4 py-3 text-right font-mono">v{product.pricingVersion}</td>
                <td className="px-4 py-3">
                  <Badge tone={product.isActive ? "success" : "neutral"}>
                    {product.isActive ? "active" : "hidden"}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
