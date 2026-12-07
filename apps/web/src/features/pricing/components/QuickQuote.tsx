"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  calculatePrice,
  formatMoney,
  InvalidConfigurationError,
  money,
  type ConfigurableProduct,
  type PriceBreakdown,
} from "@dh/core";
import { buttonVariants } from "@/components/atoms";
import { cn } from "@/lib/cn";
import { DivisionIcon } from "@/features/marketing";

export type QuickQuoteProps = {
  products: { product: ConfigurableProduct; divisionSlug: string }[];
};

const percent = (bps: number) => `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 1)}%`;

/**
 * PRD §12 "live instant-price calculator" for visitors: pick a product, size and
 * quantity and see the GST-inclusive price instantly — computed in the browser by
 * the same engine that prices the cart and checkout, so the numbers always match.
 */
export function QuickQuote({ products }: QuickQuoteProps) {
  const [slug, setSlug] = useState(products[0]?.product.slug ?? "");
  const current = products.find((p) => p.product.slug === slug)?.product;
  const rules = current?.sizeRules ?? null;

  const [width, setWidth] = useState(50);
  const [height, setHeight] = useState(50);
  const [quantity, setQuantity] = useState(100);

  const choose = (next: ConfigurableProduct) => {
    setSlug(next.slug);
    // Snap size and quantity into the new product's allowed range.
    if (next.sizeRules) {
      setWidth((w) => clamp(w, next.sizeRules!.minWidthMm, next.sizeRules!.maxWidthMm));
      setHeight((h) => clamp(h, next.sizeRules!.minHeightMm, next.sizeRules!.maxHeightMm));
    }
    setQuantity((q) => clamp(q, next.qtyRules.min, next.qtyRules.max));
  };

  const result = useMemo((): { breakdown: PriceBreakdown } | { error: string } | null => {
    if (!current) return null;
    try {
      return {
        breakdown: calculatePrice(current, {
          widthMm: rules ? width : null,
          heightMm: rules ? height : null,
          quantity,
        }),
      };
    } catch (error) {
      if (error instanceof InvalidConfigurationError) {
        return { error: error.issues[0]?.message ?? "Check the values" };
      }
      throw error;
    }
  }, [current, rules, width, height, quantity]);

  if (!current) return null;
  const b = result && "breakdown" in result ? result.breakdown : null;
  const fmt = (minor: number) => formatMoney(money(minor, current.currency));
  const defaults = b?.selections.map((s) => s.valueLabel).join(" · ");

  return (
    <div className="grid overflow-hidden rounded-[1.5rem] border border-line bg-paper-raised shadow-[0_30px_60px_-40px_rgba(22,24,15,0.45)] lg:grid-cols-[1.25fr_1fr]">
      {/* Inputs */}
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-mono text-[11px] tracking-[0.2em] text-ink-muted uppercase">
            1 · Product
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {products.map(({ product, divisionSlug }) => {
              const active = product.slug === slug;
              return (
                <button
                  key={product.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => choose(product)}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-control border p-3 text-left text-sm transition-all duration-(--duration-base) ease-out-soft",
                    active
                      ? "border-ink bg-ink text-paper shadow-md"
                      : "border-line bg-paper hover:-translate-y-0.5 hover:border-ink-muted",
                  )}
                >
                  <DivisionIcon
                    slug={divisionSlug}
                    className={cn("size-7", active ? "text-accent" : "text-ink-muted")}
                  />
                  <span className="leading-tight font-medium">{product.name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-mono text-[11px] tracking-[0.2em] text-ink-muted uppercase">
            2 · Size &amp; quantity
          </legend>
          <div className="grid gap-4 sm:grid-cols-3">
            {rules ? (
              <>
                <NumberField
                  label="Width (mm)"
                  value={width}
                  min={rules.minWidthMm}
                  max={rules.maxWidthMm}
                  step={rules.stepMm}
                  onChange={setWidth}
                />
                <NumberField
                  label="Height (mm)"
                  value={height}
                  min={rules.minHeightMm}
                  max={rules.maxHeightMm}
                  step={rules.stepMm}
                  onChange={setHeight}
                />
              </>
            ) : (
              <p className="self-end text-sm text-ink-muted sm:col-span-2">
                Fixed size — choose the exact option on the next step.
              </p>
            )}
            <NumberField
              label="Quantity"
              value={quantity}
              min={current.qtyRules.min}
              max={current.qtyRules.max}
              step={current.qtyRules.step}
              onChange={setQuantity}
            />
          </div>
          {defaults && (
            <p className="text-xs text-ink-muted">
              Priced with standard options ({defaults}). Change materials and finishes next.
            </p>
          )}
        </fieldset>
      </div>

      {/* Price */}
      <div className="relative flex flex-col justify-between gap-6 overflow-hidden bg-ink p-6 text-paper sm:p-8">
        <div
          aria-hidden="true"
          className="absolute -top-16 -right-16 size-48 rounded-full bg-accent/25 blur-3xl"
        />
        <div className="relative flex flex-col gap-2" aria-live="polite">
          <p className="font-mono text-[11px] tracking-[0.2em] text-paper/60 uppercase">
            Your price, GST included
          </p>
          {b ? (
            <>
              <p
                key={b.total}
                className="animate-fade-up font-display text-5xl font-bold tracking-tight"
              >
                {fmt(b.total)}
              </p>
              <p className="font-mono text-sm text-paper/70">
                {fmt(b.unitGross)} per unit · {b.quantity} units
              </p>
              {b.discount && (
                <p className="mt-2 w-fit rounded-full bg-success/20 px-3 py-1 text-xs font-medium text-[#9fe0b8]">
                  {percent(b.discount.bps)} volume discount applied
                </p>
              )}
              {b.nextTier && (
                <button
                  type="button"
                  onClick={() => setQuantity(b.nextTier!.minQty)}
                  className="mt-2 w-fit text-left text-sm text-paper/80 underline decoration-accent underline-offset-4 hover:text-paper"
                >
                  Order {b.nextTier.minQty}+ and pay {fmt(b.nextTier.unitGross)} each →
                </button>
              )}
            </>
          ) : (
            <p className="text-sm text-[#ffb59a]">
              {result && "error" in result ? result.error : "Choose a product"}
            </p>
          )}
        </div>
        <div className="relative flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
          <Link href={`/products/${current.slug}`} className={buttonVariants({ size: "lg" })}>
            Customise &amp; design →
          </Link>
        </div>
      </div>
    </div>
  );
}

function NumberField(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const { label, value, min, max, step, onChange } = props;
  const id = `qq-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex h-11 items-stretch overflow-hidden rounded-control border border-line bg-paper focus-within:border-ink">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(clamp(value - step, min, max))}
          className="w-9 text-lg text-ink-muted hover:bg-line/40 hover:text-ink"
        >
          −
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : ""}
          onChange={(e) => onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))}
          className="w-full min-w-0 bg-transparent text-center font-mono text-base outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(clamp(value + step, min, max))}
          className="w-9 text-lg text-ink-muted hover:bg-line/40 hover:text-ink"
        >
          +
        </button>
      </div>
      <p className="font-mono text-[10px] text-ink-muted">
        {min}–{max.toLocaleString("en-IN")}
      </p>
    </div>
  );
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}
