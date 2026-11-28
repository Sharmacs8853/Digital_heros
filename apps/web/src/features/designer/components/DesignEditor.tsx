"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import Link from "next/link";
import {
  createEditorState,
  designDocumentSchema,
  editorReducer,
  hasBlockingIssues,
  validateDesign,
  type EditorAction,
  type MeasureText,
  type PrintArea,
} from "@dh/core";
import { Alert, Button, buttonVariants } from "@/components/atoms";
import { loadBrowserMeasure } from "../lib/fonts";
import { DesignCanvas } from "./DesignCanvas";
import { PreflightPanel } from "./PreflightPanel";
import { TextProperties } from "./TextProperties";

export type DesignEditorProps = {
  productName: string;
  printArea: PrintArea;
  /** Minimum image DPI for this product type (print_spec.dpi). */
  minDpi: number;
  /** localStorage key for the on-device draft (one per product + size). */
  draftKey: string;
  backHref: string;
};

/**
 * Web-to-print designer (PRD §6). Pure state lives in @dh/core's editorReducer;
 * this component wires it to the SVG canvas, panels, keyboard and draft storage.
 * Saving to the account arrives in the next step.
 */
export function DesignEditor({
  productName,
  printArea,
  minDpi,
  draftKey,
  backHref,
}: DesignEditorProps) {
  const [state, dispatch] = useReducer(editorReducer, printArea, (area) => createEditorState(area));
  const [measure, setMeasure] = useState<MeasureText | null>(null);
  const [fontError, setFontError] = useState(false);
  const [preview, setPreview] = useState(false);
  // The untouched starting document; never autosaved, so it can't overwrite a stored draft.
  const initialDoc = useRef(state.doc);

  // Fonts must be loaded before measuring, or text would be fitted with fallback metrics.
  useEffect(() => {
    // measure IS a function, so wrap it: setState(fn) would call it as an updater.
    loadBrowserMeasure().then(
      (fn) => setMeasure(() => fn),
      () => setFontError(true),
    );
  }, []);

  // Restore the on-device draft (localStorage only exists in the browser, hence an effect).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      const parsed = raw ? designDocumentSchema.safeParse(JSON.parse(raw)) : null;
      if (parsed?.success) dispatch({ type: "load", doc: parsed.data });
    } catch {
      // Corrupt draft: start fresh.
    }
  }, [draftKey]);

  // Autosave every change after the first one.
  useEffect(() => {
    if (state.doc !== initialDoc.current) localStorage.setItem(draftKey, JSON.stringify(state.doc));
  }, [draftKey, state.doc]);

  useKeyboardShortcuts(state.selectedId, dispatch);

  const issues = useMemo(
    () => (measure ? validateDesign(state.doc, { printArea, measure, minDpi }) : []),
    [state.doc, printArea, measure, minDpi],
  );

  const selected = state.doc.elements.find((e) => e.id === state.selectedId) ?? null;

  if (fontError) {
    return <Alert tone="danger">Couldn’t load the design fonts. Please refresh the page.</Alert>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="flex flex-col gap-3" aria-label={`Design ${productName}`}>
        <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Design tools">
          <Button
            size="sm"
            onClick={() => dispatch({ type: "add-text", id: crypto.randomUUID().slice(0, 12) })}
          >
            + Add text
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={state.past.length === 0}
            onClick={() => dispatch({ type: "undo" })}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={state.future.length === 0}
            onClick={() => dispatch({ type: "redo" })}
            title="Redo (Ctrl+Shift+Z)"
          >
            Redo
          </Button>
          <label className="ml-auto flex items-center gap-2 text-sm">
            Background
            <input
              type="color"
              value={state.doc.canvas.background}
              onChange={(e) =>
                dispatch({ type: "set-background", color: e.target.value.toUpperCase() })
              }
              className="h-9 w-12 cursor-pointer rounded-control border border-line bg-paper-raised p-1"
            />
          </label>
          <Button
            size="sm"
            variant={preview ? "primary" : "secondary"}
            aria-pressed={preview}
            onClick={() => setPreview((p) => !p)}
          >
            {preview ? "Back to editing" : "Proof preview"}
          </Button>
        </div>

        {measure ? (
          <DesignCanvas state={state} dispatch={dispatch} measure={measure} preview={preview} />
        ) : (
          <div
            className="aspect-[4/3] w-full animate-pulse rounded-control bg-line/40"
            aria-busy="true"
          />
        )}

        <p className="font-mono text-xs text-ink-muted">
          {printArea.widthMm} × {printArea.heightMm} mm
          {printArea.bleedMm > 0 && ` · ${printArea.bleedMm} mm bleed (tinted, trimmed off)`} ·
          dashed line = safe area · Delete removes · arrows nudge 1 mm (Shift = 10 mm)
        </p>
      </section>

      <aside className="flex flex-col gap-5">
        <div className="rounded-card border border-line bg-paper-raised p-4">
          {selected?.type === "text" && measure ? (
            <TextProperties element={selected} dispatch={dispatch} measure={measure} />
          ) : (
            <p className="text-sm text-ink-muted">
              {state.doc.elements.length === 0
                ? "Start with “+ Add text”."
                : "Select an element on the canvas to edit it."}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Preflight</h2>
          <PreflightPanel issues={issues} dispatch={dispatch} />
        </div>

        <p className="text-xs text-ink-muted">
          {hasBlockingIssues(issues)
            ? "Fix the errors above before ordering."
            : "Draft saved on this device. Saving to your account comes next."}
        </p>

        <Link href={backHref} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          ← Back to options
        </Link>
      </aside>
    </div>
  );
}

/** Delete, arrow-key nudge, undo/redo, Escape — ignored while typing in a field. */
function useKeyboardShortcuts(selectedId: string | null, dispatch: (action: EditorAction) => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;

      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        dispatch({ type: event.shiftKey ? "redo" : "undo" });
        return;
      }
      if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        dispatch({ type: "redo" });
        return;
      }
      if (event.key === "Escape") {
        dispatch({ type: "select", id: null });
        return;
      }
      if (!selectedId) return;

      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        dispatch({ type: "remove", id: selectedId });
        return;
      }
      const step = event.shiftKey ? 10 : 1;
      const delta = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      }[event.key];
      if (delta) {
        event.preventDefault();
        dispatch({ type: "nudge", id: selectedId, dx: delta[0]!, dy: delta[1]! });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, dispatch]);
}
