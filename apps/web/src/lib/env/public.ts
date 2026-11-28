import { z } from "zod";

/**
 * Public (browser-safe) environment variables.
 *
 * Each value must be read with a literal `process.env.NEXT_PUBLIC_*` expression so
 * Next.js can inline it into the client bundle — do not iterate over `process.env`.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url().refine((value) => new URL(value).pathname === "/", {
    message:
      "Must be the project root, e.g. https://<ref>.supabase.co — remove any path such as /rest/v1/",
  }),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cached: PublicEnv | undefined;

/** Validated lazily so `next build` works in CI without real secrets. */
export function publicEnv(): PublicEnv {
  cached ??= publicEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  return cached;
}
