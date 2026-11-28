import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { safeNextPath } from "@dh/core";
import { AuthTemplate } from "@/components/templates";
import { AuthFormSkeleton, LoginForm, type LoginFormProps } from "@/features/auth";
import { signIn } from "@/server/modules/auth";

export const metadata: Metadata = { title: "Log in" };

const NOTICES: Record<string, LoginFormProps["notice"]> = {
  confirm_failed: {
    tone: "danger",
    text: "That confirmation link is invalid, expired, or was opened in a different browser. Try logging in, or sign up again for a new link.",
  },
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthTemplate
      title="Welcome back"
      description="Log in to track orders, approve proofs and reorder in one click."
      footer={
        <>
          New here?{" "}
          <Link href="/signup" className="font-medium text-ink underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {/* searchParams are request data, so the form streams in behind Suspense. */}
      <Suspense fallback={<AuthFormSkeleton fields={2} />}>
        <LoginFormFromUrl searchParams={searchParams} />
      </Suspense>
    </AuthTemplate>
  );
}

async function LoginFormFromUrl({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const notice = typeof params.error === "string" ? NOTICES[params.error] : undefined;
  return <LoginForm action={signIn} next={next} notice={notice} />;
}
