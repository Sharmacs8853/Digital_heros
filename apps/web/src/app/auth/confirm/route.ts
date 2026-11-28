import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeNextPath } from "@dh/core";
import { createServerDb } from "@/server/shared/supabase-server";

/**
 * Landing point for links in Supabase auth emails (sign-up confirmation now;
 * password reset later). Supports both link styles:
 *  - `?code=…`                  PKCE flow (Supabase's default email template)
 *  - `?token_hash=…&type=…`     token-hash template (works across devices)
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  const db = await createServerDb();

  let ok = false;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  if (code) {
    ok = !(await db.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await db.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }

  const destination = ok ? next : "/login?error=confirm_failed";
  return NextResponse.redirect(new URL(destination, request.url));
}
