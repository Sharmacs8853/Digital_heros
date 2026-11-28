import "server-only";
import { cache } from "react";
import { forbidden, redirect } from "next/navigation";
import { connection } from "next/server";
import type { Enums } from "@dh/core";
import { createServerDb } from "./supabase-server";

/**
 * Data Access Layer for identity. Every page, Server Action and route handler
 * asks this module "who is calling?" — never trust proxy.ts alone.
 */

export type AppRole = Enums<"app_role">;

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: AppRole;
};

/**
 * The verified current user, or null. `getClaims()` validates the JWT signature
 * (unlike `getSession()`, which trusts the cookie). The role is read from
 * `profiles`, never from client-editable user metadata.
 * Wrapped in React `cache` so several components in one request share one lookup.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // getClaims() reads the clock (token expiry). With Cache Components, time may only be
  // read at request time, so opt in explicitly — cookies() alone isn't enough during
  // runtime prefetches, where cookies resolve but the clock is still guarded.
  await connection();
  const db = await createServerDb();
  const { data, error } = await db.auth.getClaims();
  if (error || !data) return null;

  const userId = data.claims.sub;
  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("full_name, role")
    .eq("id", userId)
    .single();

  if (profileError) {
    // A signed-in user without a profile means the signup trigger failed — log loudly.
    console.error("Profile lookup failed", { userId, code: profileError.code });
    return null;
  }

  return {
    id: userId,
    email: data.claims.email ?? "",
    fullName: profile.full_name,
    role: profile.role,
  };
});

/** Use in protected pages: returns the user or redirects to login (and back afterwards). */
export async function requireUser(returnTo: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return user;
}

/**
 * Use in admin pages and admin Server Actions.
 * Signed out → login (and back). Signed in but not admin → 403 (renders app/forbidden.tsx).
 * The role comes from `profiles`, and RLS (`is_admin()`) enforces the same rule in the DB.
 */
export async function requireAdmin(returnTo: string): Promise<CurrentUser> {
  const user = await requireUser(returnTo);
  if (user.role !== "admin") forbidden();
  return user;
}
