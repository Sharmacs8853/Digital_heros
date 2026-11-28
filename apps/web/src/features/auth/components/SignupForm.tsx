"use client";

import { useActionState } from "react";
import { PASSWORD_MIN_LENGTH } from "@dh/core";
import { Alert, Button } from "@/components/atoms";
import { FormField } from "@/components/molecules";
import { initialFormState, type FormAction } from "@/lib/form-state";

type SignupField = "fullName" | "email" | "password";

export type SignupFormProps = {
  /** Server Action injected by the page (features never import server code). */
  action: FormAction<SignupField>;
};

export function SignupForm({ action }: SignupFormProps) {
  const [state, formAction, pending] = useActionState(action, initialFormState);

  // Email confirmation is on: replace the form with next steps.
  if (state.status === "success") {
    return <Alert tone="success">{state.message}</Alert>;
  }

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {state.message && <Alert tone="danger">{state.message}</Alert>}

      <FormField
        label="Full name"
        name="fullName"
        autoComplete="name"
        required
        defaultValue={state.values?.fullName}
        error={state.fieldErrors?.fullName}
      />
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        error={state.fieldErrors?.password}
      />

      <Button type="submit" fullWidth disabled={pending} aria-busy={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
