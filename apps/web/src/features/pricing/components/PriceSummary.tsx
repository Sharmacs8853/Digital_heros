import { formatMoney, money, type PriceBreakdown } from "@dh/core";

export type PriceSummaryProps = {
  breakdown: PriceBreakdown;
  /** Called when the customer accepts the "order more, pay less" nudge. */
  onChooseQuantity: (quantity: number) => void;
};

const percent = (bps: number) => `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 1)}%`;

/** Total first (what the customer pays), then the line-by-line breakdown. */
export function PriceSummary({ breakdown: b, onChooseQuantity }: PriceSummaryProps) {
  const fmt = (minor: number) => formatMoney(money(minor, b.currency));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm text-ink-muted">Total incl. {b.tax.label}</p>
        <p className="font-display text-4xl font-bold tracking-tight" aria-live="polite">
          {fmt(b.total)}
        </p>
        <p className="font-mono text-xs text-ink-muted">
          {fmt(b.unitGross)} per unit · {b.quantity} {b.quantity === 1 ? "unit" : "units"}
        </p>
      </div>

      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 border-t border-line pt-4 text-sm">
        <dt className="text-ink-muted">
          {b.quantity} × {fmt(b.unitNet)}
        </dt>
        <dd className="text-right font-mono">{fmt(b.subtotalNet)}</dd>

        {b.discount && (
          <>
            <dt className="text-success">Volume discount ({percent(b.discount.bps)})</dt>
            <dd className="text-right font-mono text-success">−{fmt(b.discount.amount)}</dd>
          </>
        )}

        {b.setupFee > 0 && (
          <>
            <dt className="text-ink-muted">Setup fee (once per order)</dt>
            <dd className="text-right font-mono">{fmt(b.setupFee)}</dd>
          </>
        )}

        <dt className="text-ink-muted">
          {b.tax.label} ({percent(b.tax.bps)})
        </dt>
        <dd className="text-right font-mono">{fmt(b.tax.amount)}</dd>

        {/* One full-width row, so the rule above "Total" is unbroken (no column gap). */}
        <div className="col-span-2 mt-1 flex justify-between gap-4 border-t border-line pt-2 font-medium">
          <dt>Total</dt>
          <dd className="font-mono">{fmt(b.total)}</dd>
        </div>
      </dl>

      {b.nextTier && (
        <button
          type="button"
          onClick={() => onChooseQuantity(b.nextTier!.minQty)}
          className="rounded-control border border-accent/40 bg-accent/5 px-3 py-2.5 text-left text-sm transition-colors duration-(--duration-fast) hover:bg-accent/10"
        >
          Order <strong>{b.nextTier.minQty}</strong> and pay{" "}
          <strong>{fmt(b.nextTier.unitGross)}</strong> per unit — save{" "}
          {percent(b.nextTier.savingsBps)} each →
        </button>
      )}
    </div>
  );
}
