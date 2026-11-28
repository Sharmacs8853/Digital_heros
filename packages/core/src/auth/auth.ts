import { z } from "zod";

/**
 * Auth input rules shared by web forms, server actions and a future mobile app.
 * Messages are user-facing.
 */

const normalisedEmail = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
  z.email({ error: "Enter a valid email address" }),
);

export const PASSWORD_MIN_LENGTH = 8;
// bcrypt (used by Supabase Auth) ignores everything after 72 bytes.
export const PASSWORD_MAX_LENGTH = 72;

export const newPasswordSchema = z
  .string({ error: "Enter a password" })
  .min(PASSWORD_MIN_LENGTH, { error: `Use at least ${PASSWORD_MIN_LENGTH} characters` })
  .max(PASSWORD_MAX_LENGTH, { error: `Use ${PASSWORD_MAX_LENGTH} characters or fewer` });

export const signUpSchema = z.object({
  fullName: z
    .string({ error: "Enter your name" })
    .trim()
    .min(2, { error: "Enter your name" })
    .max(120, { error: "Use 120 characters or fewer" }),
  email: normalisedEmail,
  password: newPasswordSchema,
});

export const signInSchema = z.object({
  email: normalisedEmail,
  // No length rules on sign-in: never hint at the password policy to an attacker.
  password: z.string({ error: "Enter your password" }).min(1, { error: "Enter your password" }),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

export const DEFAULT_AFTER_LOGIN_PATH = "/account";

/**
 * Returns a safe in-app path to redirect to after login, or the default.
 * Blocks open redirects: only same-origin absolute paths are allowed
 * ("/orders?x=1" ok; "//evil.com", "/\\evil.com", "https://evil.com" rejected).
 */
export function safeNextPath(raw: unknown, fallback = DEFAULT_AFTER_LOGIN_PATH): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 512) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  // Reject control characters and backslashes anywhere (browsers normalise "\" to "/").
  if (/[\\\u0000-\u001f]/.test(raw)) return fallback;
  return raw;
}
