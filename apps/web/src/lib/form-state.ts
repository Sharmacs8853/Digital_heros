import { z } from "zod";

/**
 * The result a Server Action returns to a form (via React's useActionState).
 * Shared by server actions and client form components.
 */
export type FormState<TField extends string = string> = {
  status: "idle" | "error" | "success";
  /** Form-level message (e.g. "Incorrect email or password"). */
  message?: string;
  /** First error per field, keyed by input name. */
  fieldErrors?: Partial<Record<TField, string>>;
  /** Non-secret values to re-fill after a failed submit. Never include passwords. */
  values?: Partial<Record<TField, string>>;
};

export const initialFormState: FormState = { status: "idle" };

export type FormAction<TField extends string = string> = (
  previous: FormState<TField>,
  formData: FormData,
) => Promise<FormState<TField>>;

export function fieldErrorsFrom<TField extends string>(
  error: z.ZodError,
): Partial<Record<TField, string>> {
  const { fieldErrors } = z.flattenError(error);
  const result: Partial<Record<TField, string>> = {};
  for (const [field, messages] of Object.entries(fieldErrors) as [TField, string[]][]) {
    if (messages?.[0]) result[field] = messages[0];
  }
  return result;
}

/** Read a text field from FormData without trusting its type. */
export function textField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}
