import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env/public";

/**
 * Proxy (Next 16's renamed middleware) — runs before every matched request.
 *
 * 1. Refreshes the Supabase session cookie so Server Components see a valid token.
 * 2. Optimistic redirects only. Real authorization lives in pages, Server Actions
 *    and RLS (see server/shared/auth.ts). Never rely on this file alone.
 */

const SIGNED_IN_ONLY = ["/account", "/admin", "/cart", "/orders"];
const GUEST_ONLY = ["/login", "/signup"];

const matches = (pathname: string, prefixes: string[]) =>
  prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

export async function proxy(request: NextRequest) {
  const env = publicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          // Make refreshed tokens visible to this request's rendering…
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          // …and send them back to the browser, uncached by any CDN.
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );

  // Must run before any response is produced so a token refresh is not lost.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  if (!signedIn && matches(pathname, SIGNED_IN_ONLY)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return redirectKeepingSession(loginUrl, response);
  }

  if (signedIn && matches(pathname, GUEST_ONLY)) {
    return redirectKeepingSession(new URL("/account", request.url), response);
  }

  return response;
}

/** A redirect must carry any refreshed session cookies, or the user gets logged out. */
function redirectKeepingSession(url: URL, from: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = from.headers.get(header);
    if (value) redirect.headers.set(header, value);
  }
  return redirect;
}

export const config = {
  // Skip static assets and images; everything else gets a fresh session.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
  ],
};
