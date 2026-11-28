import type { Metadata } from "next";
import Link from "next/link";
import { AuthTemplate } from "@/components/templates";
import { SignupForm } from "@/features/auth";
import { signUp } from "@/server/modules/auth";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return (
    <AuthTemplate
      title="Create your account"
      description="Save designs, approve proofs online and reorder past jobs in one click."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-ink underline-offset-4 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <SignupForm action={signUp} />
    </AuthTemplate>
  );
}
