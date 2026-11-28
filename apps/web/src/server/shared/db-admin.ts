import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@dh/core";
import { publicEnv } from "@/lib/env/public";
import { serverEnv } from "@/lib/env/server";
import type { Db } from "./db";

/**
 * Service-role client: BYPASSES RLS. Use only for writes the server owns
 * (e.g. price_quotes) after the caller's identity has been verified.
 * Never pass it to code that builds queries from user input without checks.
 */
export function createAdminDb(): Db {
  return createClient<Database>(
    publicEnv().NEXT_PUBLIC_SUPABASE_URL,
    serverEnv().SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
