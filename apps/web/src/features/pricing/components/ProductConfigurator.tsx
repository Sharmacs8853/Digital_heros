"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  calculatePrice,
  formatMoney,
  InvalidConfigurationError,
  minorUnitDigits,
  money,
  resolvePrintArea,
  toDesignSearch,
  type ConfigIssue,
  type ConfigurableProduct,
  type PriceBreakdown,
  type QuoteRequest,
} from "@dh/core";
import { Alert, Button, buttonVariants } from "@/components/atoms";
import { FormField } from "@/components/molecules";
import { useSaveQuote } from "../hooks/useSaveQuote";
import { OptionGroupPicker } from "./OptionGroupPicker";
import { PriceSummary } from "./PriceSummary";

export type ProductConfiguratorProps = {
  product: ConfigurableProduct;
  /** Login URL that returns to this page afterwards. */
  loginHref: string;
};

type Result =
  { ok: true; breakdown: PriceBreakdown } | { ok: false; issues: readonly ConfigIssue[] };

/**
 * Domain organism: configure a product and see the price instantly.
 * The price is computed in the browser with the SAME engine the server uses
 * (@dh/core calculatePrice), so it updates on every keystroke with no network call.
 * Saving re-prices on the server, which is the authoritative price.
 */
export function ProductConfigurator({ product, loginHref }: ProductConfiguratorProps) {
  const size = product.sizeRules;
  const [width, setWidth] = useState(() =>
    size ? String(startValue(size.minWidthMm, size.maxWidthMm, size.stepMm)) : "",
  );
  const [height, setHeight] = useState(() =>
    size ? String(startValue(size.minHeightMm, size.maxHeightMm, size.stepMm)) : "",
  );
  const [quantity, setQuantity] = useState(() => String(product.qtyRules.min));
  const [options, setOptions] = useState<Record<string, string>>(() => defaultOptions(product));
  const { state: saveState, save, reset } = useSaveQuote();

  const request: QuoteRequest = {
    productSlug: product.slug,
    widthMm: size ? toNumber(width) : null,
    heightMm: size ? toNumber(height) : null,
    quantity: toNumber(quantity) ?? Number.NaN,
    options,
  };

  const result = useMemo<Result>(() => {
    try {
      return { ok: true, breakdown: calculatePrice(product, request) };
    } catch (error) {
      if (error instanceof InvalidConfigurationError) return { ok: false, issues: error.issues };
      throw error;
    }
    // `request` is rebuilt each render; these are its real inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, width, height, quantity, options]);

  // Link to the designer with the RESOLVED options, only when this config has a print area.
  const designHref = (() => {
    if (!result.ok) return null;
    const resolved = Object.fromEntries(result.breakdown.selections.map((s) => [s.group, s.value]));
    const config = { widthMm: request.widthMm, heightMm: request.heightMm, options: resolved };
    return resolvePrintArea(product, config)
      ? `/products/${product.slug}/design?${toDesignSearch(config)}&q=${result.breakdown.quantity}`
      : null;
  })();

  const issueFor = (field: string) =>
    result.ok ? undefined : result.issues.find((i) => i.field === field)?.message;

  // Any edit invalidates a previously saved quote.
  const edit =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      if (saveState.status !== "idle") reset();
    };

  // Display-only conversion of a major-unit adder (₹2.00) for the option hint.
  const fmtAdder = (amount: number) =>
    formatMoney(
      money(Math.round(amount * 10 ** minorUnitDigits(product.currency)), product.currency),
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => event.preventDefault()}
        aria-label={`Configure ${product.name}`}
      >
        {size && (
          <div className="grid grid-cols-2 gap-3">
            <FormField
              label="Width (mm)"
              name="widthMm"
              type="number"
              inputMode="numeric"
              min={size.minWidthMm}
              max={size.maxWidthMm}
              step={size.stepMm}
              value={width}
              onChange={(e) => edit(setWidth)(e.target.value)}
              error={issueFor("widthMm")}
              hint={`${size.minWidthMm}–${size.maxWidthMm} mm`}
            />
            <FormField
              label="Height (mm)"
              name="heightMm"
              type="number"
              inputMode="numeric"
              min={size.minHeightMm}
              max={size.maxHeightMm}
              step={size.stepMm}
              value={height}
              onChange={(e) => edit(setHeight)(e.target.value)}
              error={issueFor("heightMm")}
              hint={`${size.minHeightMm}–${size.maxHeightMm} mm`}
            />
          </div>
        )}

        {product.optionGroups.map((group) => (
          <OptionGroupPicker
            key={group.code}
            group={group}
            value={options[group.code]}
            onChange={(code) => edit(setOptions)({ ...options, [group.code]: code })}
            error={issueFor(`options.${group.code}`)}
            formatAdder={fmtAdder}
          />
        ))}

        <div className="max-w-48">
          <FormField
            label="Quantity"
            name="quantity"
            type="number"
            inputMode="numeric"
            min={product.qtyRules.min}
            max={product.qtyRules.max}
            step={product.qtyRules.step}
            value={quantity}
            onChange={(e) => edit(setQuantity)(e.target.value)}
            error={issueFor("quantity")}
            hint={`Minimum ${product.qtyRules.min}`}
          />
        </div>

        {product.volumeTiers.length > 0 && (
          <p className="text-xs text-ink-muted">
            Volume discounts:{" "}
            {[...product.volumeTiers]
              .sort((a, b) => a.minQty - b.minQty)
              .map((t) => `${t.minQty}+ → ${t.discountBps / 100}% off`)
              .join(" · ")}
          </p>
        )}
      </form>

      <aside className="flex h-fit flex-col gap-4 rounded-card border border-line bg-paper-raised p-5 lg:sticky lg:top-6">
        {result.ok ? (
          <PriceSummary
            breakdown={result.breakdown}
            onChooseQuantity={(qty) => edit(setQuantity)(String(qty))}
          />
        ) : (
          <p className="text-sm text-ink-muted" role="status">
            Fix the highlighted fields to see your price.
          </p>
        )}

        {designHref && (
          <Link href={designHref} className={buttonVariants({ fullWidth: true })}>
            Design your artwork →
          </Link>
        )}

        <Button
          type="button"
          variant={designHref ? "secondary" : "primary"}
          fullWidth
          disabled={!result.ok || saveState.status === "saving"}
          aria-busy={saveState.status === "saving"}
          onClick={() => save(request)}
        >
          {saveState.status === "saving" ? "Saving…" : "Save quote"}
        </Button>

        <SaveFeedback
          state={saveState}
          loginHref={loginHref}
          localTotal={result.ok ? result.breakdown.total : null}
        />
      </aside>
    </div>
  );
}

function SaveFeedback({
  state,
  loginHref,
  localTotal,
}: {
  state: ReturnType<typeof useSaveQuote>["state"];
  loginHref: string;
  localTotal: number | null;
}) {
  switch (state.status) {
    case "saved": {
      const serverTotal = state.breakdown.total;
      const fmt = formatMoney(money(serverTotal, state.breakdown.currency));
      return serverTotal === localTotal ? (
        <Alert tone="success">
          Quote saved · <span className="font-mono">{state.quoteId.slice(0, 8)}</span>. Valid for 7
          days.
        </Alert>
      ) : (
        // "No surprises": the server price wins, and we say so.
        <Alert tone="info">Prices were just updated. Your saved quote is {fmt}.</Alert>
      );
    }
    case "login-required":
      return (
        <Alert tone="info">
          <Link href={loginHref} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Log in
          </Link>{" "}
          to save this quote.
        </Alert>
      );
    case "error":
      return <Alert tone="danger">{state.message}</Alert>;
    default:
      return null;
  }
}

/** Empty → null (engine says "Enter a …"); anything else → Number (engine validates). */
function toNumber(text: string): number | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : Number(trimmed);
}

/** A friendly starting size: 50 mm, nudged onto the allowed range and step. */
function startValue(min: number, max: number, step: number): number {
  const target = Math.max(min, 50);
  return Math.min(max, min + Math.ceil((target - min) / step) * step);
}

function defaultOptions(product: ConfigurableProduct): Record<string, string> {
  const result: Record<string, string> = {};
  for (const group of product.optionGroups) {
    const fallback = group.values.find((v) => v.isDefault && v.isActive);
    if (fallback) result[group.code] = fallback.code;
  }
  return result;
}
