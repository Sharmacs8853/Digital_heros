import Link from "next/link";
import { buttonVariants } from "@/components/atoms";
import { getCurrentUser } from "@/server/shared/auth";
import { createServerDb } from "@/server/shared/supabase-server";
import { countCartItems } from "@/server/modules/cart";

/** Header links that depend on the session. Render inside <Suspense>. */
export async function AuthNav() {
  const user = await getCurrentUser();

  if (user) {
    // A failing count must never break the header: show the link without a number.
    const cartCount = await countCartItems(await createServerDb()).catch(() => null);
    return (
      <div className="flex items-center gap-2">
        {/* UI hint only — /admin itself enforces the role with requireAdmin(). */}
        {user.role === "admin" && (
          <Link href="/admin" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Admin
          </Link>
        )}
        <Link
          href="/cart"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
          aria-label={cartCount ? `Cart, ${cartCount} items` : "Cart"}
        >
          Cart
          {cartCount ? (
            <span className="rounded-full bg-accent px-1.5 font-mono text-[11px] text-accent-ink">
              {cartCount}
            </span>
          ) : null}
        </Link>
        <Link href="/account" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          {user.fullName?.split(" ")[0] ?? "My account"}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
        Log in
      </Link>
      <Link href="/signup" className={buttonVariants({ size: "sm" })}>
        Sign up
      </Link>
    </div>
  );
}
