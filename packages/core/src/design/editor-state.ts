import { constrainToSafeArea, safeRect } from "./geometry";
import {
  DESIGN_LIMITS,
  DESIGN_SCHEMA_VERSION,
  type DesignDocument,
  type DesignElement,
  type ImageElement,
  type PrintArea,
  type TextElement,
} from "./schema";
import { MM_PER_PT } from "./text-fit";

/**
 * Editor state as a pure reducer (no React, no DOM), shared by the web editor and a
 * future mobile editor. Every change goes through constrainToSafeArea, so the state
 * can never hold unprintable artwork (PRD §6).
 */

export type EditorState = Readonly<{
  printArea: PrintArea;
  doc: DesignDocument;
  selectedId: string | null;
  past: readonly DesignDocument[];
  future: readonly DesignDocument[];
}>;

export type ElementPatch =
  Partial<Omit<TextElement, "id" | "type">> | Partial<Omit<ImageElement, "id" | "type">>;

export type EditorAction =
  | { type: "add-text"; id: string }
  | {
      type: "add-image";
      id: string;
      assetPath: string;
      naturalWidthPx: number;
      naturalHeightPx: number;
    }
  | {
      type: "update";
      id: string;
      patch: ElementPatch;
      /** false while dragging: the gesture's single history entry comes from "checkpoint". */
      record?: boolean;
    }
  /** Move by a relative amount in mm (arrow keys). */
  | { type: "nudge"; id: string; dx: number; dy: number }
  | { type: "remove"; id: string }
  | { type: "select"; id: string | null }
  | { type: "set-background"; color: string }
  /** Save an undo point, e.g. at the start of a drag. */
  | { type: "checkpoint" }
  | { type: "undo" }
  | { type: "redo" }
  /** Replace the document (e.g. a restored draft); ignored if made for another print area. */
  | { type: "load"; doc: DesignDocument };

export const HISTORY_LIMIT = 100;

export function emptyDesign(area: PrintArea): DesignDocument {
  return {
    version: DESIGN_SCHEMA_VERSION,
    canvas: { ...area, background: "#FFFFFF" },
    elements: [],
  };
}

/** Start editing; a saved draft is reused only if it was made for the same print area. */
export function createEditorState(area: PrintArea, draft?: DesignDocument | null): EditorState {
  const c = draft?.canvas;
  const sameArea =
    c !== undefined &&
    c.widthMm === area.widthMm &&
    c.heightMm === area.heightMm &&
    c.bleedMm === area.bleedMm &&
    c.safeMarginMm === area.safeMarginMm;
  return {
    printArea: area,
    doc: sameArea && draft ? draft : emptyDesign(area),
    selectedId: null,
    past: [],
    future: [],
  };
}

/** A new text box: 70 % of the safe width, centred, font sized to its height. */
export function newTextElement(id: string, area: PrintArea): TextElement {
  const safe = safeRect(area);
  const width = safe.width * 0.7;
  const height = Math.min(safe.height, Math.max(safe.height * 0.3, 4));
  const fontSizePt = clamp(Math.round((height * 0.6) / MM_PER_PT), 6, 72);
  return {
    id,
    type: "text",
    x: safe.x + (safe.width - width) / 2,
    y: safe.y + (safe.height - height) / 2,
    width,
    height,
    rotation: 0,
    locked: false,
    text: "Your text",
    fontFamily: "space-grotesk",
    fontWeight: 700,
    fontSizePt,
    tracking: 0,
    lineHeight: 1.2,
    align: "center",
    color: "#16180F",
    fit: { shrinkToFit: true, minFontSizePt: 6, maxFontSizePt: 200, minTracking: -50 },
  };
}

/** A new image: fits in half the safe area, keeps its aspect ratio, centred. */
export function newImageElement(
  asset: { id: string; assetPath: string; naturalWidthPx: number; naturalHeightPx: number },
  area: PrintArea,
): ImageElement {
  const safe = safeRect(area);
  const aspect = asset.naturalWidthPx / asset.naturalHeightPx;
  let width = safe.width * 0.5;
  let height = width / aspect;
  if (height > safe.height * 0.5) {
    height = safe.height * 0.5;
    width = height * aspect;
  }
  return {
    id: asset.id,
    type: "image",
    x: safe.x + (safe.width - width) / 2,
    y: safe.y + (safe.height - height) / 2,
    width,
    height,
    rotation: 0,
    locked: false,
    assetPath: asset.assetPath,
    naturalWidthPx: asset.naturalWidthPx,
    naturalHeightPx: asset.naturalHeightPx,
  };
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "add-text": {
      if (state.doc.elements.length >= DESIGN_LIMITS.maxElements) return state;
      const element = newTextElement(action.id, state.printArea);
      return {
        ...commit(state, { ...state.doc, elements: [...state.doc.elements, element] }),
        selectedId: element.id,
      };
    }

    case "add-image": {
      if (state.doc.elements.length >= DESIGN_LIMITS.maxElements) return state;
      const element = newImageElement(action, state.printArea);
      return {
        ...commit(state, { ...state.doc, elements: [...state.doc.elements, element] }),
        selectedId: element.id,
      };
    }

    case "update": {
      const current = state.doc.elements.find((e) => e.id === action.id);
      if (!current) return state;
      const merged = sanitize({ ...current, ...action.patch } as DesignElement);
      const next = constrainToSafeArea(merged, state.printArea);
      const doc = {
        ...state.doc,
        elements: state.doc.elements.map((e) => (e.id === action.id ? next : e)),
      };
      return action.record === false ? { ...state, doc } : commit(state, doc);
    }

    case "nudge": {
      const current = state.doc.elements.find((e) => e.id === action.id);
      if (!current || current.locked) return state;
      return editorReducer(state, {
        type: "update",
        id: action.id,
        patch: { x: current.x + action.dx, y: current.y + action.dy },
      });
    }

    case "remove": {
      if (!state.doc.elements.some((e) => e.id === action.id)) return state;
      const doc = { ...state.doc, elements: state.doc.elements.filter((e) => e.id !== action.id) };
      return {
        ...commit(state, doc),
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      };
    }

    case "select":
      return { ...state, selectedId: action.id };

    case "set-background":
      return commit(state, {
        ...state.doc,
        canvas: { ...state.doc.canvas, background: action.color },
      });

    case "checkpoint":
      return {
        ...state,
        past: [...state.past, state.doc].slice(-HISTORY_LIMIT),
        future: [],
      };

    case "undo": {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return {
        ...state,
        doc: previous,
        past: state.past.slice(0, -1),
        future: [state.doc, ...state.future],
        selectedId: keepSelection(previous, state.selectedId),
      };
    }

    case "load":
      return createEditorState(state.printArea, action.doc);

    case "redo": {
      const [next, ...rest] = state.future;
      if (!next) return state;
      return {
        ...state,
        doc: next,
        past: [...state.past, state.doc].slice(-HISTORY_LIMIT),
        future: rest,
        selectedId: keepSelection(next, state.selectedId),
      };
    }
  }
}

function commit(state: EditorState, doc: DesignDocument): EditorState {
  return { ...state, doc, past: [...state.past, state.doc].slice(-HISTORY_LIMIT), future: [] };
}

/** Keep values inside the limits the schema enforces, so the document always validates. */
function sanitize(el: DesignElement): DesignElement {
  const rotation = ((((el.rotation + 180) % 360) + 360) % 360) - 180; // −180…180
  const base = {
    ...el,
    rotation,
    width: Math.max(DESIGN_LIMITS.minElementMm, el.width),
    height: Math.max(DESIGN_LIMITS.minElementMm, el.height),
  };
  if (base.type !== "text") return base;
  return {
    ...base,
    text: base.text.slice(0, DESIGN_LIMITS.maxTextLength),
    fontSizePt: clamp(base.fontSizePt, base.fit.minFontSizePt, base.fit.maxFontSizePt),
  };
}

const keepSelection = (doc: DesignDocument, id: string | null) =>
  id && doc.elements.some((e) => e.id === id) ? id : null;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
