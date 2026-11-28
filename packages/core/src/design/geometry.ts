import type { DesignElement, PrintArea } from "./schema";

/** Axis-aligned rectangle in mm. */
export type Rect = Readonly<{ x: number; y: number; width: number; height: number }>;

/** Floating-point tolerance for "inside" checks: 1 µm, far below print precision. */
export const EPSILON_MM = 0.001;

type Box = Pick<DesignElement, "x" | "y" | "width" | "height" | "rotation">;

/** The area every element must stay inside: trim box inset by the safe margin. */
export function safeRect(area: PrintArea): Rect {
  return {
    x: area.safeMarginMm,
    y: area.safeMarginMm,
    width: area.widthMm - 2 * area.safeMarginMm,
    height: area.heightMm - 2 * area.safeMarginMm,
  };
}

/** Bounding box of the element AFTER rotation (what actually gets printed). */
export function rotatedBounds(box: Box): Rect {
  const theta = (box.rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(theta));
  const sin = Math.abs(Math.sin(theta));
  const halfW = (box.width / 2) * cos + (box.height / 2) * sin;
  const halfH = (box.width / 2) * sin + (box.height / 2) * cos;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  return { x: cx - halfW, y: cy - halfH, width: 2 * halfW, height: 2 * halfH };
}

export function isInside(inner: Rect, outer: Rect): boolean {
  return (
    inner.x >= outer.x - EPSILON_MM &&
    inner.y >= outer.y - EPSILON_MM &&
    inner.x + inner.width <= outer.x + outer.width + EPSILON_MM &&
    inner.y + inner.height <= outer.y + outer.height + EPSILON_MM
  );
}

/**
 * Print-area constraint (PRD §6): returns the element moved — and, if it is too
 * big, scaled down keeping its aspect ratio — so its ROTATED bounds sit inside the
 * safe area. The editor calls this on every drag / resize / rotate, so
 * unprintable artwork can't be created in the first place.
 */
export function constrainToSafeArea<T extends Box>(element: T, area: PrintArea): T {
  const safe = safeRect(area);
  const bounds = rotatedBounds(element);
  // Already printable: return it untouched (no float drift from re-centring).
  if (isInside(bounds, safe)) return element;

  let { width, height } = element;
  const scale = Math.min(1, safe.width / bounds.width, safe.height / bounds.height);
  if (scale < 1) {
    width *= scale;
    height *= scale;
  }

  const fitted = rotatedBounds({ ...element, width, height });
  const halfW = fitted.width / 2;
  const halfH = fitted.height / 2;
  const cx = clamp(element.x + element.width / 2, safe.x + halfW, safe.x + safe.width - halfW);
  const cy = clamp(element.y + element.height / 2, safe.y + halfH, safe.y + safe.height - halfH);

  return { ...element, width, height, x: cx - width / 2, y: cy - height / 2 };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
