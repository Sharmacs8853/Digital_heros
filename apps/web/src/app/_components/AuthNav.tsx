import Link from "next/link";
import { buttonVariants } from "@/components/atoms";
import { getCurrentUser } from "@/server/shared/auth";

/** Header links that depend on the session. Render inside <Suspense>. */
export async function AuthNav() {
  const user = await getCurrentUser();

  if (user) {
    return (
      <div className="flex items-center gap-2">
        {/* UI hint only — /admin itself enforces the role with requireAdmin(). */}
        {user.role === "admin" && (
          <Link href="/admin" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Admin
          </Link>
        )}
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
