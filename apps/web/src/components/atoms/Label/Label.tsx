import type { LabelHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** Atom: form label. */
export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-medium text-ink", className)} {...props} />;
}
