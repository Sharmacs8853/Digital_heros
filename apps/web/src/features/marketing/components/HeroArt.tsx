import type { CSSProperties } from "react";

const tilt = (deg: number, delay: number): CSSProperties =>
  ({ "--tilt": `${deg}deg`, animationDelay: `${delay}s` }) as CSSProperties;

/**
 * Decorative hero composition: a die-cut sticker, a race bib, a stamp impression
 * and a live-price tag, drawn in CSS and gently floating. Purely visual.
 */
export function HeroArt({ priceLabel }: { priceLabel: string }) {
  return (
    <div aria-hidden="true" className="relative mx-auto aspect-square w-full max-w-md select-none">
      {/* Frosted-glass backdrop over the hero photo */}
      <div className="absolute inset-6 rounded-[2rem] border border-paper/20 bg-paper/10 shadow-2xl backdrop-blur-md" />

      {/* Race bib */}
      <div
        className="animate-float absolute top-[14%] left-[10%] w-[58%] rounded-xl border border-line bg-paper-raised p-4 shadow-[0_18px_40px_-18px_rgba(22,24,15,0.35)]"
        style={tilt(-5, 0)}
      >
        <div className="flex justify-between">
          <span className="size-2.5 rounded-full border border-ink/40" />
          <span className="size-2.5 rounded-full border border-ink/40" />
        </div>
        <p className="mt-1 font-mono text-[10px] tracking-[0.25em] text-ink-muted uppercase">
          City run 2026
        </p>
        <p className="font-display text-6xl leading-none font-bold tracking-tight text-ink sm:text-7xl">
          042
        </p>
        <p className="mt-1 text-xs font-medium text-ink-muted">ASHA RAO</p>
        <div className="mt-3 h-1.5 rounded-full bg-accent" />
      </div>

      {/* Die-cut sticker */}
      <div
        className="animate-float absolute right-[8%] bottom-[16%] flex size-[42%] items-center justify-center rounded-full bg-accent shadow-[0_18px_40px_-16px_rgba(224,83,31,0.65)]"
        style={tilt(8, 1.2)}
      >
        <div className="flex size-[86%] flex-col items-center justify-center rounded-full border-2 border-dashed border-accent-ink/60 text-center text-accent-ink">
          <span className="font-display text-3xl leading-none font-extrabold tracking-tight sm:text-4xl">
            Hello!
          </span>
          <span className="mt-1 font-mono text-[9px] tracking-[0.3em] uppercase">die-cut</span>
        </div>
      </div>

      {/* Stamp impression */}
      <div
        className="animate-float absolute bottom-[12%] left-[12%] rounded-md border-[3px] border-info/80 px-3 py-1.5 text-info/90"
        style={tilt(-12, 2.1)}
      >
        <p className="font-display text-lg font-bold tracking-[0.2em]">APPROVED</p>
        <p className="text-center font-mono text-[9px] tracking-[0.3em]">PROOF v2</p>
      </div>

      {/* Live price tag */}
      <div
        className="animate-float absolute top-[8%] right-[6%] rounded-full border border-line bg-ink px-4 py-2 text-paper shadow-lg"
        style={tilt(4, 0.6)}
      >
        <p className="font-mono text-xs">
          <span className="mr-1.5 inline-block size-1.5 rounded-full bg-success align-middle" />
          {priceLabel}
        </p>
      </div>
    </div>
  );
}
