import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type PageHeroProps = {
  eyebrow: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Optional photo behind a dark scrim. */
  image?: StaticImageData;
  /** Right-hand slot (profile card, status, actions). */
  aside?: ReactNode;
  /** Full-width slot under the title (e.g. a progress tracker). */
  children?: ReactNode;
  /** Extra bottom padding when content overlaps the band (stats cards). */
  overlap?: boolean;
};

/**
 * Template: the dark, photographic page header shared by inner pages (account,
 * orders, cart…), so every page opens with the same confident band as the home page.
 */
export function PageHero({
  eyebrow,
  title,
  description,
  image,
  aside,
  children,
  overlap = false,
}: PageHeroProps) {
  return (
    <section className="grain relative isolate overflow-hidden bg-ink text-paper">
      {image && (
        <Image
          src={image}
          alt=""
          fill
          preload
          placeholder="blur"
          sizes="100vw"
          className="animate-kenburns -z-20 object-cover opacity-50"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(110deg,rgba(22,24,15,0.97)_0%,rgba(22,24,15,0.86)_55%,rgba(22,24,15,0.6)_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-48 -left-24 -z-10 size-[30rem] rounded-full bg-accent/20 blur-3xl"
      />
      <div
        className={cn(
          "mx-auto flex max-w-6xl flex-col gap-8 px-5 pt-14 lg:pt-16",
          overlap ? "pb-28" : "pb-12 lg:pb-14",
        )}
      >
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="flex max-w-2xl flex-col gap-3">
            <p className="animate-fade-up font-mono text-[11px] tracking-[0.25em] text-accent uppercase">
              {eyebrow}
            </p>
            <h1
              className="animate-fade-up font-display text-5xl leading-[1.02] font-semibold text-balance sm:text-6xl"
              style={{ "--i": 1 } as React.CSSProperties}
            >
              {title}
            </h1>
            {description && (
              <p
                className="animate-fade-up max-w-xl text-lg text-paper/70"
                style={{ "--i": 2 } as React.CSSProperties}
              >
                {description}
              </p>
            )}
          </div>
          {aside && (
            <div className="animate-fade-up shrink-0" style={{ "--i": 2 } as React.CSSProperties}>
              {aside}
            </div>
          )}
        </div>
        {children}
      </div>
    </section>
  );
}
