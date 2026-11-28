import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@dh/core";
import { publicEnv } from "@/lib/env/public";
import type { Db } from "./db";

/**
 * User-scoped Supabase client: reads the session from request cookies, so every
 * query runs as the signed-in user and RLS applies to them.
 * Create a new one per request — never share it.
 */
export async function createServerDb(): Promise<Db> {
  const cookieStore = await cookies();
  const env = publicEnv();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components cannot write cookies. Safe to ignore: proxy.ts
            // refreshes the session on every request before rendering starts.
          }
        },
      },
    },
  );
}
