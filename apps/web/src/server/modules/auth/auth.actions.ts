"use server";

import { redirect } from "next/navigation";
import { DEFAULT_AFTER_LOGIN_PATH, safeNextPath, signInSchema, signUpSchema } from "@dh/core";
import { publicEnv } from "@/lib/env/public";
import { fieldErrorsFrom, textField, type FormState } from "@/lib/form-state";
import { createServerDb } from "@/server/shared/supabase-server";

type SignInField = "email" | "password";
type SignUpField = "fullName" | "email" | "password";

/**
 * Sign in with email + password.
 * Errors are deliberately vague ("incorrect email or password") so the form
 * cannot be used to discover which emails have accounts.
 */
export async function signIn(
  _previous: FormState<SignInField>,
  formData: FormData,
): Promise<FormState<SignInField>> {
  const values = { email: textField(formData, "email") };
  const next = safeNextPath(formData.get("next"));

  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const db = await createServerDb();
  const { error } = await db.auth.signInWithPassword(parsed.data);

  if (error) {
    if (error.code === "email_not_confirmed") {
      return {
        status: "error",
        message: "Please confirm your email first. Check your inbox for the link.",
        values,
      };
    }
    if (error.code === "over_request_rate_limit") {
      return { status: "error", message: "Too many attempts. Please wait a minute.", values };
    }
    return { status: "error", message: "Incorrect email or password.", values };
  }

  redirect(next);
}

/**
 * Create a customer account. The `profiles` row (role = customer) is created by
 * the database trigger; the role can never come from this form.
 */
export async function signUp(
  _previous: FormState<SignUpField>,
  formData: FormData,
): Promise<FormState<SignUpField>> {
  const values = {
    fullName: textField(formData, "fullName"),
    email: textField(formData, "email"),
  };

  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const { fullName, email, password } = parsed.data;
  const confirmUrl = new URL("/auth/confirm", publicEnv().NEXT_PUBLIC_APP_URL);
  confirmUrl.searchParams.set("next", DEFAULT_AFTER_LOGIN_PATH);

  const db = await createServerDb();
  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: confirmUrl.toString() },
  });

  if (error) {
    switch (error.code) {
      case "user_already_exists":
      case "email_exists":
        return {
          status: "error",
          message: "An account with this email already exists. Try logging in instead.",
          values,
        };
      case "weak_password":
        return { status: "error", fieldErrors: { password: error.message }, values };
      case "over_email_send_rate_limit":
      case "over_request_rate_limit":
        return {
          status: "error",
          message: "Too many sign-up attempts right now. Please try again in a few minutes.",
          values,
        };
      default:
        console.error("Sign-up failed", { code: error.code, status: error.status });
        return {
          status: "error",
          message: "We couldn't create your account. Please try again.",
          values,
        };
    }
  }

  // Email confirmation OFF → Supabase returns a session: go straight in.
  if (data.session) redirect(DEFAULT_AFTER_LOGIN_PATH);

  // Email confirmation ON → the user must click the link we just emailed.
  return {
    status: "success",
    message: `We've sent a confirmation link to ${email}. Open it to activate your account.`,
  };
}

export async function signOut(): Promise<void> {
  const db = await createServerDb();
  await db.auth.signOut();
  redirect("/login");
}
