import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  /** Shows the error style and sets aria-invalid. */
  invalid?: boolean;
};

/** Atom: text input. 16px text so iOS Safari does not zoom on focus. */
export function Input({ className, invalid, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        "h-11 w-full rounded-control border border-line bg-paper-raised px-3 text-base text-ink",
        "transition-colors duration-(--duration-fast) placeholder:text-ink-muted/70",
        "hover:border-ink-muted focus-visible:border-ink",
        "aria-invalid:border-danger disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
