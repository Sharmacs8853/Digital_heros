"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/atoms";
import { cn } from "@/lib/cn";
import { MAIN_NAV } from "@/lib/site";

export type SiteHeaderProps = {
  /** Session-dependent buttons (log in / cart / account), rendered by the layout. */
  actions: ReactNode;
};

/**
 * Organism: sticky, translucent site header. Desktop shows the main navigation
 * inline; mobile folds it (and the account buttons) into a menu sheet.
 */
export function SiteHeader({ actions }: SiteHeaderProps) {
  const [open, setOpen] = useState(false);

  // Escape closes the mobile menu; the page behind doesn't scroll while it's open.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/80 backdrop-blur-md supports-[backdrop-filter]:bg-paper/70">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="group rounded-control" aria-label="Digital Heroes — home">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {MAIN_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="relative rounded-control px-3 py-2 text-sm font-medium text-ink-muted transition-colors duration-(--duration-fast) hover:text-ink after:absolute after:inset-x-3 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-accent after:transition-transform after:duration-(--duration-base) hover:after:scale-x-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">{actions}</div>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-control border border-line bg-paper-raised md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="relative block h-3 w-5">
              <span
                className={cn(
                  "absolute inset-x-0 top-0 h-0.5 rounded bg-ink transition-transform duration-(--duration-base)",
                  open && "translate-y-[5px] rotate-45",
                )}
              />
              <span
                className={cn(
                  "absolute inset-x-0 bottom-0 h-0.5 rounded bg-ink transition-transform duration-(--duration-base)",
                  open && "-translate-y-[5px] -rotate-45",
                )}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile sheet */}
      <div id="mobile-menu" hidden={!open} className="border-t border-line bg-paper md:hidden">
        <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-col px-5 py-3">
          {MAIN_NAV.map((item, i) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              style={{ "--i": i } as React.CSSProperties}
              className="animate-fade-up border-b border-line/70 py-3.5 font-display text-3xl font-semibold last:border-0"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mx-auto max-w-6xl px-5 pb-5 sm:hidden" onClick={() => setOpen(false)}>
          {actions}
        </div>
      </div>
    </header>
  );
}
