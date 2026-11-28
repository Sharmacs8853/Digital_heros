import type { ConfigurableOptionGroup, PricedOptionValue } from "@dh/core";
import { cn } from "@/lib/cn";

type OptionGroup = ConfigurableOptionGroup;
type OptionValue = PricedOptionValue;

export type OptionGroupPickerProps = {
  group: OptionGroup;
  value: string | undefined;
  onChange: (code: string) => void;
  error?: string;
  /** Formats an adder (major units) as money for the hint, e.g. "+₹2.00". */
  formatAdder: (amount: number) => string;
};

/**
 * One option group as accessible radio cards (native radios, so keyboard and
 * screen readers work for free). All input types render as cards for now;
 * colour swatches and toggles get their own visuals in a later phase.
 */
export function OptionGroupPicker({
  group,
  value,
  onChange,
  error,
  formatAdder,
}: OptionGroupPickerProps) {
  const errorId = `options-${group.code}-error`;
  const values = group.values.filter((v) => v.isActive);

  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-2 text-sm font-medium">{group.label}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {values.map((option) => (
          <label
            key={option.code}
            className={cn(
              "flex cursor-pointer flex-col gap-0.5 rounded-control border border-line bg-paper-raised px-3 py-2.5",
              "transition-colors duration-(--duration-fast) hover:border-ink-muted",
              "has-checked:border-ink has-checked:bg-paper has-focus-visible:outline-2 has-focus-visible:outline-accent",
            )}
          >
            <input
              type="radio"
              name={`option-${group.code}`}
              value={option.code}
              checked={value === option.code}
              onChange={() => onChange(option.code)}
              className="sr-only"
            />
            <span className="text-sm font-medium">{option.label}</span>
            <span className="font-mono text-[11px] text-ink-muted">
              {priceHint(option, formatAdder)}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** "Included", "+15%", "−30%", "+₹2.00 / unit" — a display hint only, never used for maths. */
function priceHint(option: OptionValue, formatAdder: (amount: number) => string): string {
  const parts: string[] = [];
  const multiplier = Number(option.priceMultiplier);
  if (multiplier !== 1) {
    const pct = Math.round((multiplier - 1) * 100);
    parts.push(pct > 0 ? `+${pct}%` : `−${Math.abs(pct)}%`);
  }
  const adder = Number(option.priceAdder);
  if (adder > 0) parts.push(`${formatAdder(adder)} / unit`);
  return parts.length > 0 ? parts.join(" · ") : "Included";
}
