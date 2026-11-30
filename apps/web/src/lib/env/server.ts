import "server-only";
import { z } from "zod";

/**
 * Server-only secrets. Importing this file from a Client Component fails the build,
 * so the service-role key can never reach the browser (ENGINEERING_PLAN §5.1).
 */
const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  // Optional until the phase that needs them; tighten to required when the feature ships.
  // Empty strings in .env count as "not set".
  STRIPE_SECRET_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined)
    .refine(
      (v) => !v || v.startsWith("sk_test_") || v.startsWith("sk_live_") || v.startsWith("rk_"),
      {
        message: "STRIPE_SECRET_KEY must start with sk_test_ (or sk_live_ in production)",
      },
    ),
  STRIPE_WEBHOOK_SECRET: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  RESEND_API_KEY: z.string().optional(),
  APP_EMAIL_FROM: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= serverEnvSchema.parse(process.env);
  return cached;
}
