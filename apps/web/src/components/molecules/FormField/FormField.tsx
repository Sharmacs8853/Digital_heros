import { Input, Label, type InputProps } from "@/components/atoms";

export type FormFieldProps = Omit<InputProps, "invalid" | "name"> & {
  name: string;
  label: string;
  /** Validation message; when present the input is marked invalid. */
  error?: string;
  /** Helper text shown when there is no error. */
  hint?: string;
};

/**
 * Molecule: Label + Input + hint/error, wired for screen readers via
 * aria-describedby so the message is read when the field gets focus.
 */
export function FormField({ name, id, label, error, hint, ...inputProps }: FormFieldProps) {
  const inputId = id ?? `field-${name}`;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        name={name}
        invalid={Boolean(error)}
        aria-describedby={message ? messageId : undefined}
        {...inputProps}
      />
      {message && (
        <p id={messageId} className={error ? "text-xs text-danger" : "text-xs text-ink-muted"}>
          {message}
        </p>
      )}
    </div>
  );
}
