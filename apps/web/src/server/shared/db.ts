import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@dh/core";
import { publicEnv } from "@/lib/env/public";

export type Db = SupabaseClient<Database>;

/**
 * Anonymous (public) client: no user session, so RLS treats every query as a
 * visitor. Used for public catalogue reads. User-scoped clients (cookies) arrive
 * in Phase 1 with authentication.
 */
export function createPublicDb(): Db {
  const env = publicEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
