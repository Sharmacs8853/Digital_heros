import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const alertVariants = cva("rounded-control border px-4 py-3 text-sm", {
  variants: {
    tone: {
      info: "border-info/30 bg-info/5 text-ink",
      success: "border-success/30 bg-success/5 text-ink",
      danger: "border-danger/30 bg-danger/5 text-danger",
    },
  },
  defaultVariants: { tone: "info" },
});

export type AlertProps = HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>;

/**
 * Atom: inline message. Errors use role="alert" (announced immediately);
 * other tones use role="status" (announced politely).
 */
export function Alert({ className, tone, ...props }: AlertProps) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(alertVariants({ tone }), className)}
      {...props}
    />
  );
}
