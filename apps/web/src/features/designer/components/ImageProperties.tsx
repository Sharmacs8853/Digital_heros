"use client";

import { effectiveDpi, type EditorAction, type ImageElement } from "@dh/core";
import { Button, Label } from "@/components/atoms";

export type ImagePropertiesProps = {
  element: ImageElement;
  dispatch: (action: EditorAction) => void;
  minDpi: number;
};

/** Properties of the selected image: print resolution, rotation, delete. */
export function ImageProperties({ element: el, dispatch, minDpi }: ImagePropertiesProps) {
  const dpi = Math.floor(effectiveDpi(el));
  const sharp = dpi >= minDpi;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">Image</p>
        <p className="font-mono text-xs text-ink-muted">
          {el.naturalWidthPx} × {el.naturalHeightPx} px · {el.width.toFixed(1)} ×{" "}
          {el.height.toFixed(1)} mm
        </p>
      </div>

      <p
        className={
          sharp
            ? "rounded-control border border-success/30 bg-success/5 px-3 py-2 text-sm"
            : "rounded-control border border-warning/30 bg-warning/5 px-3 py-2 text-sm"
        }
        aria-live="polite"
      >
        Prints at <strong>{dpi} DPI</strong>{" "}
        {sharp ? "— sharp." : `— below ${minDpi} DPI, it may look blurry. Make it smaller.`}
      </p>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="img-rotation">Rotation (°)</Label>
        <input
          id="img-rotation"
          type="number"
          min={-180}
          max={180}
          value={el.rotation}
          onChange={(e) => {
            const value = Number(e.target.value);
            if (Number.isFinite(value)) {
              dispatch({ type: "update", id: el.id, patch: { rotation: value } });
            }
          }}
          className="h-10 w-full rounded-control border border-line bg-paper-raised px-3 text-sm"
        />
      </div>

      <p className="text-xs text-ink-muted">
        Drag the corner handle to resize; proportions are kept.
      </p>

      <Button variant="danger" size="sm" onClick={() => dispatch({ type: "remove", id: el.id })}>
        Delete image
      </Button>
    </div>
  );
}
