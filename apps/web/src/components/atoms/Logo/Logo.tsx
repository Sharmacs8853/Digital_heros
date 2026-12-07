import { cn } from "@/lib/cn";

export type LogoProps = {
  className?: string;
  /** "light" for dark backgrounds (footer). */
  tone?: "dark" | "light";
};

/**
 * Atom: brand mark + wordmark. The mark is a die-cut sticker with its corner
 * peeling up — the product, not a generic icon.
 */
export function Logo({ className, tone = "dark" }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        viewBox="0 0 32 32"
        aria-hidden="true"
        className="size-8 shrink-0 transition-transform duration-(--duration-base) ease-out-soft group-hover:-rotate-6"
      >
        <path
          d="M8 3h16a5 5 0 0 1 5 5v11l-10 10H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Z"
          className={tone === "dark" ? "fill-ink" : "fill-paper"}
        />
        <path d="M29 19h-6a4 4 0 0 0-4 4v6Z" className="fill-accent" />
        <path
          d="M10.5 11.5h7M10.5 16h4"
          strokeWidth="2.4"
          strokeLinecap="round"
          className={tone === "dark" ? "stroke-paper" : "stroke-ink"}
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-[22px] font-bold",
            tone === "dark" ? "text-ink" : "text-paper",
          )}
        >
          Digital Heroes
        </span>
        <span
          className={cn(
            "mt-1 font-mono text-[9.5px] tracking-[0.22em] uppercase",
            tone === "dark" ? "text-ink-muted" : "text-paper/60",
          )}
        >
          Web-to-print
        </span>
      </span>
    </span>
  );
}
