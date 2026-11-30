import { Suspense } from "react";
import type { Metadata } from "next";
import {
  formatMoney,
  formatOrderNumber,
  money,
  ORDER_STATUS_LABELS,
  PROOF_STATUS_LABELS,
  type CurrencyCode,
} from "@dh/core";
import { Badge } from "@/components/atoms";
import { PrintFilesPanel, SendProofButton } from "@/features/proofs";
import { requireAdmin } from "@/server/shared/auth";
import { createServerDb } from "@/server/shared/supabase-server";
import { listProductsForAdmin } from "@/server/modules/catalog";
import { listPaidOrdersForAdmin } from "@/server/modules/orders";

export const metadata: Metadata = { title: "Admin" };

// Phase 1 admin home: read-only catalogue. Editing pricing arrives in Phase 2.
export default function AdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 py-12">
      <header className="flex flex-col gap-1">
        <p className="font-mono text-xs tracking-[0.2em] text-ink-muted uppercase">Admin</p>
        <h1 className="font-display text-3xl font-bold tracking-tight">Recent orders</h1>
      </header>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-card bg-line/40" />}>
        <AdminOrders />
      </Suspense>

      <h2 className="font-display text-2xl font-bold tracking-tight">Catalogue</h2>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-line/40" />}>
        <AdminCatalogue />
      </Suspense>
    </main>
  );
}

async function AdminOrders() {
  await requireAdmin("/admin");
  const orders = await listPaidOrdersForAdmin(await createServerDb());
  if (orders.length === 0) {
    return <p className="text-sm text-ink-muted">No paid orders yet.</p>;
  }

  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });
  const renderHref = (orderId: string, lineNo: number, format: "png" | "pdf") =>
    `/api/v1/admin/orders/${orderId}/lines/${lineNo}/render?format=${format}`;

  return (
    <ul className="flex flex-col gap-3">
      {orders.map((order) => (
        <li key={order.id} className="rounded-card border border-line bg-paper-raised p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-sm font-medium">{formatOrderNumber(order.orderNumber)}</p>
            <div className="flex items-center gap-2">
              <Badge tone="success">{ORDER_STATUS_LABELS[order.status]}</Badge>
              <span className="font-mono text-sm">
                {formatMoney(money(order.totalMinor, order.currency as CurrencyCode))}
              </span>
            </div>
          </div>
          <p className="text-xs text-ink-muted">
            {order.customerEmail}
            {order.paidAt && ` · paid ${date.format(new Date(order.paidAt))}`}
          </p>
          <ul className="mt-3 flex flex-col gap-1.5 border-t border-line pt-3">
            {order.lines.map((line) => (
              <li key={line.lineNo} className="flex flex-col gap-2 py-1 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-col gap-0.5">
                    <span>
                      L{line.lineNo} · {line.designName}{" "}
                      <span className="text-ink-muted">
                        ({line.productName}, {line.quantity} units)
                      </span>
                    </span>
                    <span className="text-xs text-ink-muted">
                      {line.latestProof
                        ? `Proof v${line.latestProof.version}: ${PROOF_STATUS_LABELS[line.latestProof.status]}`
                        : "No proof sent yet"}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 font-mono text-xs">
                    {line.latestProof?.status !== "approved" && (
                      <SendProofButton
                        orderId={order.id}
                        lineNo={line.lineNo}
                        label={
                          line.latestProof
                            ? `Send proof v${line.latestProof.version + 1}`
                            : "Send proof v1"
                        }
                      />
                    )}
                    {/* Quick preview of the current artwork snapshot (not the print files). */}
                    <span className="text-ink-muted">Preview:</span>
                    <a
                      className="text-accent underline-offset-4 hover:underline"
                      href={renderHref(order.id, line.lineNo, "png")}
                      target="_blank"
                      rel="noreferrer"
                    >
                      PNG
                    </a>
                    <a
                      className="text-accent underline-offset-4 hover:underline"
                      href={renderHref(order.id, line.lineNo, "pdf")}
                      target="_blank"
                      rel="noreferrer"
                    >
                      PDF
                    </a>
                  </span>
                </div>
                <PrintFilesPanel
                  orderId={order.id}
                  lineNo={line.lineNo}
                  approvedVersion={
                    line.latestProof?.status === "approved" ? line.latestProof.version : null
                  }
                  job={line.printJob}
                  files={line.printFiles}
                />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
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
