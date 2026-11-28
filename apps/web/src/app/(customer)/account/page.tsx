import { Suspense } from "react";
import type { Metadata } from "next";
import { Badge, Button } from "@/components/atoms";
import { signOut } from "@/server/modules/auth";
import { requireUser } from "@/server/shared/auth";

export const metadata: Metadata = { title: "My account" };

// Phase 1 placeholder for the customer dashboard (orders, proofs, designs arrive later).
export default function AccountPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight">My account</h1>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-card bg-line/40" />}>
        <AccountOverview />
      </Suspense>
    </main>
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
