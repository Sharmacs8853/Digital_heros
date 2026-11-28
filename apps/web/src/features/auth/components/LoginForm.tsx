"use client";

import { useActionState } from "react";
import { Alert, Button } from "@/components/atoms";
import { FormField } from "@/components/molecules";
import { initialFormState, type FormAction } from "@/lib/form-state";

type LoginField = "email" | "password";

export type LoginFormProps = {
  /** Server Action injected by the page (features never import server code). */
  action: FormAction<LoginField>;
  /** Where to go after login; already validated by the page. */
  next: string;
  /** Message to show before the first submit, e.g. after a failed email link. */
  notice?: { tone: "info" | "danger"; text: string };
};

export function LoginForm({ action, next, notice }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(action, initialFormState);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {state.status === "idle" && notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      {state.message && <Alert tone="danger">{state.message}</Alert>}

      <input type="hidden" name="next" value={next} />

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
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />

      <Button type="submit" fullWidth disabled={pending} aria-busy={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>
    </form>
  );
}
