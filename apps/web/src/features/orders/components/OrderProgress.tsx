import { ORDER_PIPELINE, ORDER_STATUS_LABELS, type OrderStatus } from "@dh/core";
import { cn } from "@/lib/cn";

const STEP_LABELS: Record<OrderStatus, string> = {
  quote: "Quote",
  order: "Paid",
  artwork: "Artwork",
  proof: "Proof",
  production: "Production",
  completed: "Completed",
  cancelled: "Cancelled",
};

/**
 * PRD §11 pipeline as a progress indicator.
 *  - "bar": slim bar + current stage (lists)
 *  - "steps": full stepper with every stage (order page, on a dark band)
 */
export function OrderProgress({
  status,
  variant = "bar",
}: {
  status: OrderStatus;
  variant?: "bar" | "steps";
}) {
  const current = Math.max(0, ORDER_PIPELINE.indexOf(status));
  const cancelled = status === "cancelled";
  const pct = cancelled ? 0 : (current / (ORDER_PIPELINE.length - 1)) * 100;

  if (variant === "bar") {
    return (
      <div
        className="flex flex-col gap-1.5"
        aria-label={`Order stage: ${ORDER_STATUS_LABELS[status]}`}
      >
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-(--duration-slow) ease-out-soft",
              cancelled ? "bg-danger" : status === "completed" ? "bg-success" : "bg-accent",
            )}
            style={{ width: `${Math.max(pct, 6)}%` }}
          />
        </div>
        <p className="font-mono text-[10px] tracking-wide text-ink-muted uppercase">
          {cancelled
            ? "Cancelled"
            : `${current} of ${ORDER_PIPELINE.length - 1} · ${STEP_LABELS[status]}`}
        </p>
      </div>
    );
  }

  return (
    <ol className="relative grid grid-cols-6 gap-2" aria-label="Order progress">
      <span aria-hidden="true" className="absolute top-3.5 right-[8%] left-[8%] h-px bg-paper/20" />
      <span
        aria-hidden="true"
        className="absolute top-3.5 left-[8%] h-px bg-accent transition-[width] duration-(--duration-slow)"
        style={{ width: `${(pct / 100) * 84}%` }}
      />
      {ORDER_PIPELINE.map((step, i) => {
        const done = !cancelled && i < current;
        const active = !cancelled && i === current;
        return (
          <li key={step} className="relative flex flex-col items-center gap-2 text-center">
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-full border font-mono text-[11px] transition-colors",
                done && "border-accent bg-accent text-accent-ink",
                active && "border-accent bg-ink text-accent ring-4 ring-accent/25",
                !done && !active && "border-paper/25 bg-ink text-paper/50",
              )}
            >
              {done ? "✓" : i + 1}
            </span>
            <span
              className={cn(
                "text-[11px] leading-tight sm:text-xs",
                active ? "font-semibold text-paper" : "text-paper/55",
              )}
            >
              {STEP_LABELS[step]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
