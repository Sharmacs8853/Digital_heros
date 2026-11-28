"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  fitText,
  MM_PER_PT,
  safeRect,
  type DesignElement,
  type EditorAction,
  type EditorState,
  type MeasureText,
  type TextElement,
} from "@dh/core";
import { fontCss } from "../lib/fonts";

export type DesignCanvasProps = {
  state: EditorState;
  dispatch: (action: EditorAction) => void;
  measure: MeasureText;
  /** Proof preview: hide guides and handles, show only what will be printed. */
  preview: boolean;
  /** Signed URLs for uploaded images, keyed by assetPath. */
  assetUrls: Readonly<Record<string, string>>;
};

type Point = { x: number; y: number };

type Gesture =
  | { kind: "move"; id: string; start: Point; origin: Point }
  | { kind: "resize"; id: string; keepAspect: boolean; aspect: number }
  | { kind: "rotate"; id: string };

const HANDLE_PX = 10;

/**
 * The design surface, drawn as SVG in millimetres (ADR-012): the viewBox IS the
 * print area, so what you see is exactly what the print-file engine renders.
 * Guides: bleed (tinted, gets trimmed), trim line, safe area (dashed).
 */
export function DesignCanvas({ state, dispatch, measure, preview, assetUrls }: DesignCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [pxPerMm, setPxPerMm] = useState(4);

  const { doc, printArea: area, selectedId } = state;
  const b = area.bleedMm;
  const viewWidth = area.widthMm + 2 * b;
  const viewHeight = area.heightMm + 2 * b;
  const safe = safeRect(area);
  const selected = doc.elements.find((e) => e.id === selectedId) ?? null;
  const handle = HANDLE_PX / pxPerMm; // constant on-screen size, in mm

  // Track the zoom level so handles and strokes keep a constant screen size.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(() => {
      const width = svg.getBoundingClientRect().width;
      if (width > 0) setPxPerMm(width / viewWidth);
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, [viewWidth]);

  /** Screen pixels → design millimetres. */
  const toMm = (event: { clientX: number; clientY: number }): Point => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  const begin = (event: ReactPointerEvent, next: Gesture) => {
    event.stopPropagation();
    svgRef.current?.setPointerCapture(event.pointerId);
    dispatch({ type: "select", id: next.id });
    dispatch({ type: "checkpoint" }); // the whole drag becomes one undo step
    gesture.current = next;
  };

  const onPointerMove = (event: ReactPointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const el = doc.elements.find((e) => e.id === g.id);
    if (!el) return;
    const p = toMm(event);

    if (g.kind === "move") {
      dispatch({
        type: "update",
        id: g.id,
        record: false,
        patch: { x: g.origin.x + (p.x - g.start.x), y: g.origin.y + (p.y - g.start.y) },
      });
    } else if (g.kind === "resize") {
      // Resize symmetrically about the centre, in the element's own (unrotated) frame.
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const t = (-el.rotation * Math.PI) / 180;
      const dx = p.x - cx;
      const dy = p.y - cy;
      let width = Math.max(2, 2 * Math.abs(dx * Math.cos(t) - dy * Math.sin(t)));
      let height = Math.max(2, 2 * Math.abs(dx * Math.sin(t) + dy * Math.cos(t)));
      if (g.keepAspect || event.shiftKey) {
        const scale = Math.max(width / el.width, height / el.height);
        width = el.width * scale;
        height = width / g.aspect;
      }
      dispatch({
        type: "update",
        id: g.id,
        record: false,
        patch: { width, height, x: cx - width / 2, y: cy - height / 2 },
      });
    } else {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      let angle = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
      if (event.shiftKey) angle = Math.round(angle / 15) * 15; // snap
      dispatch({
        type: "update",
        id: g.id,
        record: false,
        patch: { rotation: Math.round(angle * 10) / 10 },
      });
    }
  };

  const end = (event: ReactPointerEvent) => {
    if (gesture.current) svgRef.current?.releasePointerCapture(event.pointerId);
    gesture.current = null;
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`${-b} ${-b} ${viewWidth} ${viewHeight}`}
      className="h-auto max-h-[70vh] w-full touch-none rounded-control bg-paper-raised shadow-sm select-none"
      role="img"
      aria-label={`Design canvas, ${area.widthMm} by ${area.heightMm} millimetres`}
      onPointerDown={() => dispatch({ type: "select", id: null })}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <defs>
        <clipPath id="trim">
          <rect x={0} y={0} width={area.widthMm} height={area.heightMm} />
        </clipPath>
      </defs>

      {/* Background fills the bleed so no white edge shows after trimming. */}
      <g clipPath={preview ? "url(#trim)" : undefined}>
        <rect x={-b} y={-b} width={viewWidth} height={viewHeight} fill={doc.canvas.background} />
        {doc.elements.map((el) => (
          <ElementView
            key={el.id}
            element={el}
            measure={measure}
            imageUrl={el.type === "image" ? assetUrls[el.assetPath] : undefined}
            interactive={!preview}
            onPointerDown={(event) =>
              !el.locked &&
              begin(event, {
                kind: "move",
                id: el.id,
                start: toMm(event),
                origin: { x: el.x, y: el.y },
              })
            }
          />
        ))}
      </g>

      {!preview && (
        <g pointerEvents="none">
          {b > 0 && (
            <path
              d={`M${-b},${-b}h${viewWidth}v${viewHeight}h${-viewWidth}z M0,0v${area.heightMm}h${area.widthMm}v${-area.heightMm}z`}
              fillRule="evenodd"
              fill="var(--color-danger)"
              fillOpacity={0.1}
            />
          )}
          <rect
            x={0}
            y={0}
            width={area.widthMm}
            height={area.heightMm}
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          <rect
            x={safe.x}
            y={safe.y}
            width={safe.width}
            height={safe.height}
            fill="none"
            stroke="var(--color-info)"
            strokeDasharray="4 3"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        </g>
      )}

      {!preview && selected && (
        <SelectionHandles
          element={selected}
          handle={handle}
          onResize={(event) =>
            begin(event, {
              kind: "resize",
              id: selected.id,
              keepAspect: selected.type === "image",
              aspect: selected.width / selected.height,
            })
          }
          onRotate={(event) => begin(event, { kind: "rotate", id: selected.id })}
        />
      )}
    </svg>
  );
}

function ElementView({
  element,
  measure,
  imageUrl,
  interactive,
  onPointerDown,
}: {
  element: DesignElement;
  measure: MeasureText;
  imageUrl: string | undefined;
  interactive: boolean;
  onPointerDown: (event: ReactPointerEvent) => void;
}) {
  const cx = element.x + element.width / 2;
  const cy = element.y + element.height / 2;

  return (
    <g
      transform={`rotate(${element.rotation} ${cx} ${cy})`}
      onPointerDown={interactive ? onPointerDown : undefined}
      className={interactive && !element.locked ? "cursor-move" : undefined}
    >
      {/* Invisible hit area so the whole box is draggable, not only the glyphs. */}
      <rect
        x={element.x}
        y={element.y}
        width={element.width}
        height={element.height}
        fill="transparent"
      />
      {element.type === "text" ? (
        <TextView element={element} measure={measure} showOverflow={interactive} />
      ) : imageUrl ? (
        <image
          href={imageUrl}
          x={element.x}
          y={element.y}
          width={element.width}
          height={element.height}
          preserveAspectRatio="none"
          pointerEvents="none"
        />
      ) : (
        // URL missing (e.g. expired link): keep the space visible instead of hiding it.
        <rect
          x={element.x}
          y={element.y}
          width={element.width}
          height={element.height}
          fill="var(--color-line)"
        />
      )}
    </g>
  );
}

function TextView({
  element: el,
  measure,
  showOverflow,
}: {
  element: TextElement;
  measure: MeasureText;
  showOverflow: boolean;
}) {
  const fit = fitText(el, measure);
  const sizeMm = fit.fontSizePt * MM_PER_PT;
  const spacing = (fit.tracking / 1000) * sizeMm;
  // SVG adds letter-spacing after the LAST glyph too; shift to keep visual alignment.
  const anchor = { left: "start", center: "middle", right: "end" } as const;
  const x =
    el.align === "left"
      ? el.x
      : el.align === "center"
        ? el.x + el.width / 2 + spacing / 2
        : el.x + el.width + spacing;
  const top = el.y + (el.height - fit.heightMm) / 2;

  return (
    <>
      <text
        textAnchor={anchor[el.align]}
        dominantBaseline="central"
        fill={el.color}
        fontSize={sizeMm}
        fontWeight={el.fontWeight}
        letterSpacing={spacing}
        style={{ fontFamily: fontCss(el.fontFamily), whiteSpace: "pre" }}
      >
        {fit.lines.map((line, i) => (
          <tspan key={i} x={x} y={top + (i + 0.5) * sizeMm * el.lineHeight}>
            {line}
          </tspan>
        ))}
      </text>
      {showOverflow && !fit.fits && (
        <rect
          x={el.x}
          y={el.y}
          width={el.width}
          height={el.height}
          fill="none"
          stroke="var(--color-danger)"
          strokeDasharray="3 2"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />
      )}
    </>
  );
}

function SelectionHandles({
  element: el,
  handle,
  onResize,
  onRotate,
}: {
  element: DesignElement;
  handle: number;
  onResize: (event: ReactPointerEvent) => void;
  onRotate: (event: ReactPointerEvent) => void;
}) {
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const rotateY = el.y - handle * 2.5;

  return (
    <g transform={`rotate(${el.rotation} ${cx} ${cy})`}>
      <rect
        x={el.x}
        y={el.y}
        width={el.width}
        height={el.height}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {!el.locked && (
        <>
          <line
            x1={cx}
            y1={el.y}
            x2={cx}
            y2={rotateY}
            stroke="var(--color-accent)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
          <circle
            cx={cx}
            cy={rotateY}
            r={handle / 2}
            fill="var(--color-paper-raised)"
            stroke="var(--color-accent)"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            className="cursor-grab"
            onPointerDown={onRotate}
          >
            <title>Rotate (hold Shift to snap to 15°)</title>
          </circle>
          <rect
            x={el.x + el.width - handle / 2}
            y={el.y + el.height - handle / 2}
            width={handle}
            height={handle}
            fill="var(--color-accent)"
            className="cursor-nwse-resize"
            onPointerDown={onResize}
          >
            <title>Resize (hold Shift to keep proportions)</title>
          </rect>
        </>
      )}
    </g>
  );
}
