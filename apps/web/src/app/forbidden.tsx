import Link from "next/link";
import { buttonVariants } from "@/components/atoms";

// Rendered when a server component calls forbidden() (e.g. requireAdmin for a customer).
export default function Forbidden() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-5 py-16">
      <p className="font-mono text-xs tracking-[0.2em] text-ink-muted uppercase">Error 403</p>
      <h1 className="font-display text-3xl font-bold tracking-tight">Not authorised</h1>
      <p className="text-ink-muted">Your account doesn’t have access to this page.</p>
      <Link href="/account" className={buttonVariants({ variant: "secondary" })}>
        Go to my account
      </Link>
    </main>
  );
}
