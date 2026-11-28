"use client";

import {
  FONT_FAMILIES,
  fitText,
  type EditorAction,
  type FontFamily,
  type MeasureText,
  type TextElement,
} from "@dh/core";
import { Button, Label } from "@/components/atoms";
import { cn } from "@/lib/cn";
import { FONT_LABELS } from "../lib/fonts";

export type TextPropertiesProps = {
  element: TextElement;
  dispatch: (action: EditorAction) => void;
  measure: MeasureText;
};

const control =
  "h-10 w-full rounded-control border border-line bg-paper-raised px-3 text-sm hover:border-ink-muted focus-visible:border-ink";

/** Properties of the selected text element. Every change is clamped by the reducer. */
export function TextProperties({ element: el, dispatch, measure }: TextPropertiesProps) {
  const update = (patch: Partial<Omit<TextElement, "id" | "type">>) =>
    dispatch({ type: "update", id: el.id, patch });
  const fit = fitText(el, measure);
  const shrunk = fit.fits && (fit.fontSizePt < el.fontSizePt || fit.tracking < el.tracking);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="prop-text">Text</Label>
        <textarea
          id="prop-text"
          value={el.text}
          rows={3}
          maxLength={500}
          onChange={(e) => update({ text: e.target.value })}
          className={cn(control, "h-auto py-2 text-base")}
        />
        <p className="text-xs text-ink-muted">
          Tip: use {"{{field}}"} (e.g. {"{{bib_number}}"}) for CSV variable data.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="prop-font">Font</Label>
          <select
            id="prop-font"
            value={el.fontFamily}
            onChange={(e) => update({ fontFamily: e.target.value as FontFamily })}
            className={control}
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f} value={f}>
                {FONT_LABELS[f]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="prop-size">Size (pt)</Label>
          <input
            id="prop-size"
            type="number"
            min={el.fit.minFontSizePt}
            max={el.fit.maxFontSizePt}
            step={1}
            value={el.fontSizePt}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (Number.isFinite(value) && value > 0) update({ fontSizePt: value });
            }}
            className={control}
          />
        </div>
      </div>

      <div className="grid grid-cols-[auto_1fr] items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="prop-color">Colour</Label>
          <input
            id="prop-color"
            type="color"
            value={el.color}
            onChange={(e) => update({ color: e.target.value.toUpperCase() })}
            className="h-10 w-14 cursor-pointer rounded-control border border-line bg-paper-raised p-1"
          />
        </div>
        <div className="flex gap-1" role="group" aria-label="Text style">
          <ToggleButton
            pressed={el.fontWeight === 700}
            onClick={() => update({ fontWeight: el.fontWeight === 700 ? 400 : 700 })}
            label="Bold"
          >
            <span className="font-bold">B</span>
          </ToggleButton>
          {(["left", "center", "right"] as const).map((align) => (
            <ToggleButton
              key={align}
              pressed={el.align === align}
              onClick={() => update({ align })}
              label={`Align ${align}`}
            >
              {align === "left" ? "⇤" : align === "center" ? "↔" : "⇥"}
            </ToggleButton>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="prop-rotation">Rotation (°)</Label>
          <input
            id="prop-rotation"
            type="number"
            min={-180}
            max={180}
            value={el.rotation}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (Number.isFinite(value)) update({ rotation: value });
            }}
            className={control}
          />
        </div>
        <label className="flex items-center gap-2 self-end pb-2.5 text-sm">
          <input
            type="checkbox"
            checked={el.fit.shrinkToFit}
            onChange={(e) => update({ fit: { ...el.fit, shrinkToFit: e.target.checked } })}
          />
          Shrink to fit
        </label>
      </div>

      <p className="font-mono text-xs text-ink-muted" aria-live="polite">
        {!fit.fits
          ? `Doesn’t fit — even at ${fit.fontSizePt} pt. Make the box bigger or shorten the text.`
          : shrunk
            ? `Auto-fitted: prints at ${fit.fontSizePt} pt, tracking ${fit.tracking}`
            : `Prints at ${fit.fontSizePt} pt`}
      </p>

      <Button variant="danger" size="sm" onClick={() => dispatch({ type: "remove", id: el.id })}>
        Delete text
      </Button>
    </div>
  );
}

function ToggleButton({
  pressed,
  onClick,
  label,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "h-10 w-10 rounded-control border text-sm transition-colors duration-(--duration-fast)",
        pressed
          ? "border-ink bg-ink text-paper"
          : "border-line bg-paper-raised hover:border-ink-muted",
      )}
    >
      {children}
    </button>
  );
}
