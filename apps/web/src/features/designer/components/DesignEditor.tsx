"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createEditorState,
  designDocumentSchema,
  editorReducer,
  hasBlockingIssues,
  validateDesign,
  type DesignConfig,
  type DesignDocument,
  type EditorAction,
  type MeasureText,
  type PrintArea,
} from "@dh/core";
import { Alert, Button, buttonVariants, Input, Label } from "@/components/atoms";
// Cross-feature use is deliberate: the designer is where a design becomes an order line.
import { AddToCart } from "@/features/cart";
import { saveDesignRemote, uploadAsset } from "../lib/design-api";
import { loadBrowserMeasure } from "../lib/fonts";
import { DesignCanvas } from "./DesignCanvas";
import { ImageProperties } from "./ImageProperties";
import { PreflightPanel } from "./PreflightPanel";
import { TextProperties } from "./TextProperties";

export type DesignEditorProps = {
  productSlug: string;
  productName: string;
  /** Resolved configuration (size + options) this design is for. */
  config: DesignConfig;
  printArea: PrintArea;
  /** Minimum image DPI for this product type (print_spec.dpi). */
  minDpi: number;
  /** A saved design to continue, or null for a new one. */
  design: { id: string; name: string; document: DesignDocument } | null;
  /** Signed URLs for the saved design's images. */
  assetUrls: Record<string, string>;
  /** localStorage key for the on-device draft of a NEW (unsaved) design. */
  draftKey: string;
  /** Quantity chosen on the product page, and the product's minimum. */
  initialQuantity: number;
  minQuantity: number;
  backHref: string;
};

type Notice = { tone: "success" | "danger" | "info"; text: string } | null;

/**
 * Web-to-print designer (PRD §6). Pure state lives in @dh/core's editorReducer;
 * this component wires it to the SVG canvas, panels, keyboard, uploads and saving.
 */
export function DesignEditor(props: DesignEditorProps) {
  const { productSlug, productName, config, printArea, minDpi, design, draftKey, backHref } = props;
  const { initialQuantity, minQuantity } = props;
  const router = useRouter();

  const [state, dispatch] = useReducer(editorReducer, null, () =>
    createEditorState(printArea, design?.document),
  );
  const [measure, setMeasure] = useState<MeasureText | null>(null);
  const [fontError, setFontError] = useState(false);
  const [preview, setPreview] = useState(false);
  const [designId, setDesignId] = useState(design?.id ?? null);
  const [name, setName] = useState(design?.name ?? `${productName} design`);
  const [assetUrls, setAssetUrls] = useState(props.assetUrls);
  const [busy, setBusy] = useState<"upload" | "save" | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [savedDoc, setSavedDoc] = useState<DesignDocument | null>(design?.document ?? null);
  // The untouched starting document: never autosaved, never "dirty".
  const [initialDoc] = useState(state.doc);
  const fileInput = useRef<HTMLInputElement>(null);

  const dirty = state.doc !== savedDoc && state.doc !== initialDoc;

  // Fonts must be loaded before measuring, or text would be fitted with fallback metrics.
  useEffect(() => {
    // measure IS a function, so wrap it: setState(fn) would call it as an updater.
    loadBrowserMeasure().then(
      (fn) => setMeasure(() => fn),
      () => setFontError(true),
    );
  }, []);

  // New designs keep an on-device draft until they are saved to the account.
  useEffect(() => {
    if (design) return;
    try {
      const raw = localStorage.getItem(draftKey);
      const parsed = raw ? designDocumentSchema.safeParse(JSON.parse(raw)) : null;
      if (parsed?.success) dispatch({ type: "load", doc: parsed.data });
    } catch {
      // Corrupt draft: start fresh.
    }
  }, [design, draftKey]);

  useEffect(() => {
    if (!designId && state.doc !== initialDoc) {
      localStorage.setItem(draftKey, JSON.stringify(state.doc));
    }
  }, [designId, draftKey, initialDoc, state.doc]);

  // Warn before leaving with unsaved changes to a saved design.
  useEffect(() => {
    if (!designId || !dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [designId, dirty]);

  useKeyboardShortcuts(state.selectedId, dispatch);

  const issues = useMemo(
    () => (measure ? validateDesign(state.doc, { printArea, measure, minDpi }) : []),
    [state.doc, printArea, measure, minDpi],
  );

  const selected = state.doc.elements.find((e) => e.id === state.selectedId) ?? null;

  async function onFileChosen(file: File | undefined) {
    if (!file) return;
    setBusy("upload");
    setNotice(null);
    const result = await uploadAsset(file);
    setBusy(null);
    if (fileInput.current) fileInput.current.value = ""; // allow re-choosing the same file
    if (!result.ok) {
      setNotice({ tone: "danger", text: result.message });
      return;
    }
    setAssetUrls((urls) => ({ ...urls, [result.assetPath]: result.url }));
    dispatch({
      type: "add-image",
      id: crypto.randomUUID().slice(0, 12),
      assetPath: result.assetPath,
      naturalWidthPx: result.widthPx,
      naturalHeightPx: result.heightPx,
    });
  }

  async function onSave() {
    setBusy("save");
    setNotice(null);
    const doc = state.doc;
    const result = await saveDesignRemote({ productSlug, name, config, document: doc }, designId);
    setBusy(null);
    if (!result.ok) {
      setNotice({ tone: "danger", text: result.message });
      return;
    }
    setSavedDoc(doc);
    setNotice({ tone: "success", text: "Design saved to your account." });
    if (!designId) {
      localStorage.removeItem(draftKey); // it lives in the account now
      setDesignId(result.id);
      // Put the id in the URL so a refresh or share reopens this saved design.
      router.replace(`/products/${productSlug}/design?design=${result.id}`, { scroll: false });
    }
  }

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
            disabled={busy === "upload"}
            aria-busy={busy === "upload"}
            onClick={() => fileInput.current?.click()}
          >
            {busy === "upload" ? "Uploading…" : "+ Add logo"}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => onFileChosen(e.target.files?.[0])}
          />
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

        {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

        {measure ? (
          <DesignCanvas
            state={state}
            dispatch={dispatch}
            measure={measure}
            preview={preview}
            assetUrls={assetUrls}
          />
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
        <div className="flex flex-col gap-2 rounded-card border border-line bg-paper-raised p-4">
          <Label htmlFor="design-name">Design name</Label>
          <Input
            id="design-name"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            fullWidth
            disabled={busy === "save" || name.trim() === ""}
            aria-busy={busy === "save"}
            onClick={onSave}
          >
            {busy === "save" ? "Saving…" : designId ? "Save changes" : "Save design"}
          </Button>
          <p className="text-xs text-ink-muted" aria-live="polite">
            {designId
              ? dirty
                ? "You have unsaved changes."
                : "All changes saved to your account."
              : "Not saved yet — a draft is kept on this device."}
          </p>
        </div>

        <AddToCart
          designId={designId}
          initialQuantity={initialQuantity}
          minQuantity={minQuantity}
          blockedReason={
            !designId
              ? "Save the design first, then add it to your cart."
              : dirty
                ? "Save your changes first."
                : hasBlockingIssues(issues)
                  ? "Fix the design errors below first."
                  : null
          }
        />

        <div className="rounded-card border border-line bg-paper-raised p-4">
          {selected?.type === "text" && measure ? (
            <TextProperties element={selected} dispatch={dispatch} measure={measure} />
          ) : selected?.type === "image" ? (
            <ImageProperties element={selected} dispatch={dispatch} minDpi={minDpi} />
          ) : (
            <p className="text-sm text-ink-muted">
              {state.doc.elements.length === 0
                ? "Start with “+ Add text” or “+ Add logo”."
                : "Select an element on the canvas to edit it."}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Preflight</h2>
          <PreflightPanel issues={issues} dispatch={dispatch} />
          {hasBlockingIssues(issues) && (
            <p className="text-xs text-ink-muted">You can save, but fix errors before ordering.</p>
          )}
        </div>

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
