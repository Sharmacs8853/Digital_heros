import { Suspense } from "react";
import type { Metadata } from "next";
import { Badge, Button } from "@/components/atoms";
import { signOut } from "@/server/modules/auth";
import Link from "next/link";
import { requireUser } from "@/server/shared/auth";
import { createServerDb } from "@/server/shared/supabase-server";
import { listDesigns } from "@/server/modules/designs";

export const metadata: Metadata = { title: "My account" };

// Phase 1 placeholder for the customer dashboard (orders, proofs, designs arrive later).
export default function AccountPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight">My account</h1>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-card bg-line/40" />}>
        <AccountOverview />
      </Suspense>

      <section className="flex flex-col gap-4" aria-labelledby="designs-heading">
        <h2 id="designs-heading" className="font-display text-xl font-semibold">
          My designs
        </h2>
        <Suspense fallback={<div className="h-32 animate-pulse rounded-card bg-line/40" />}>
          <MyDesigns />
        </Suspense>
      </section>
    </main>
  );
}

async function MyDesigns() {
  await requireUser("/account");
  const designs = await listDesigns(await createServerDb()); // RLS: own designs only

  if (designs.length === 0) {
    return (
      <p className="rounded-card border border-line bg-paper-raised p-6 text-sm text-ink-muted">
        No saved designs yet. Pick a product on the{" "}
        <Link href="/" className="font-medium text-ink underline-offset-4 hover:underline">
          home page
        </Link>{" "}
        and choose “Design your artwork”.
      </p>
    );
  }

  const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });
  return (
    <ul className="flex flex-col divide-y divide-line rounded-card border border-line bg-paper-raised">
      {designs.map((design) => (
        <li key={design.id}>
          <Link
            href={`/products/${design.productSlug}/design?design=${design.id}`}
            className="flex items-center justify-between gap-4 px-5 py-4 transition-colors duration-(--duration-fast) hover:bg-paper"
          >
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">{design.name}</span>
              <span className="text-sm text-ink-muted">
                {design.productName}
                {design.config.widthMm &&
                  design.config.heightMm &&
                  ` · ${design.config.widthMm} × ${design.config.heightMm} mm`}
              </span>
            </span>
            <span className="shrink-0 text-right font-mono text-xs text-ink-muted">
              {dateFormat.format(new Date(design.updatedAt))}
              <br />
              <span className="text-accent">Open →</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function AccountOverview() {
  // Authorization happens here, not only in proxy.ts.
  const user = await requireUser("/account");

  return (
    <section className="flex flex-col gap-6 rounded-card border border-line bg-paper-raised p-6">
      <dl className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <dt className="text-sm text-ink-muted">Name</dt>
        <dd className="font-medium">{user.fullName ?? "—"}</dd>

        <dt className="text-sm text-ink-muted">Email</dt>
        <dd className="font-medium break-all">{user.email}</dd>

        <dt className="text-sm text-ink-muted">Role</dt>
        <dd>
          <Badge tone={user.role === "admin" ? "accent" : "neutral"}>{user.role}</Badge>
        </dd>
      </dl>

      <form action={signOut} className="border-t border-line pt-4">
        <Button type="submit" variant="secondary">
          Log out
        </Button>
      </form>
    </section>
  );
}
