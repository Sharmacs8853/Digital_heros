import { describe, expect, it } from "vitest";
import { createEditorState, editorReducer, emptyDesign, type EditorState } from "./editor-state";
import { isInside, rotatedBounds, safeRect } from "./geometry";
import type { PrintArea, TextElement } from "./schema";

const AREA: PrintArea = { widthMm: 100, heightMm: 60, bleedMm: 3, safeMarginMm: 5 };

const run = (state: EditorState, ...actions: Parameters<typeof editorReducer>[1][]) =>
  actions.reduce(editorReducer, state);

const withText = () => run(createEditorState(AREA), { type: "add-text", id: "a" });
const first = (s: EditorState) => s.doc.elements[0] as TextElement;

describe("editorReducer", () => {
  it("adds a centred text box inside the safe area and selects it", () => {
    const s = withText();
    expect(s.selectedId).toBe("a");
    expect(isInside(rotatedBounds(first(s)), safeRect(AREA))).toBe(true);
  });

  it("clamps every move back inside the safe area", () => {
    const s = run(withText(), { type: "update", id: "a", patch: { x: 500, y: -500 } });
    expect(isInside(rotatedBounds(first(s)), safeRect(AREA))).toBe(true);
  });

  it("keeps a rotated element inside too", () => {
    const s = run(withText(), { type: "update", id: "a", patch: { rotation: 45 } });
    expect(isInside(rotatedBounds(first(s)), safeRect(AREA))).toBe(true);
    expect(first(s).rotation).toBe(45);
  });

  it("normalises rotation and clamps the font size to the placeholder limits", () => {
    const s = run(withText(), {
      type: "update",
      id: "a",
      patch: { rotation: 270, fontSizePt: 999 },
    });
    expect(first(s)).toMatchObject({ rotation: -90, fontSizePt: 200 });
  });

  it("undoes and redoes", () => {
    const moved = run(withText(), { type: "update", id: "a", patch: { text: "Hi" } });
    const undone = run(moved, { type: "undo" });
    expect(first(undone).text).toBe("Your text");
    expect(first(run(undone, { type: "redo" })).text).toBe("Hi");
  });

  it("records a whole drag as ONE undo step", () => {
    const start = withText();
    const dragged = run(
      start,
      { type: "checkpoint" },
      { type: "update", id: "a", patch: { x: 6 }, record: false },
      { type: "update", id: "a", patch: { x: 7 }, record: false },
      { type: "update", id: "a", patch: { x: 8 }, record: false },
    );
    expect(first(dragged).x).toBe(8);
    expect(first(run(dragged, { type: "undo" })).x).toBe(first(start).x);
  });

  it("a new change clears the redo stack", () => {
    const s = run(
      withText(),
      { type: "update", id: "a", patch: { text: "1" } },
      { type: "undo" },
      {
        type: "update",
        id: "a",
        patch: { text: "2" },
      },
    );
    expect(s.future).toEqual([]);
  });

  it("nudges by a relative amount, still clamped to the safe area", () => {
    const s = withText();
    expect(first(run(s, { type: "nudge", id: "a", dx: 1, dy: 0 })).x).toBeCloseTo(first(s).x + 1);
    const far = run(s, { type: "nudge", id: "a", dx: 1000, dy: 0 });
    expect(isInside(rotatedBounds(first(far)), safeRect(AREA))).toBe(true);
  });

  it("adds an image that keeps its aspect ratio and fits half the safe area", () => {
    const s = run(createEditorState(AREA), {
      type: "add-image",
      id: "logo",
      assetPath: "u1/logo.png",
      naturalWidthPx: 1000,
      naturalHeightPx: 250,
    });
    const img = s.doc.elements[0]!;
    expect(img).toMatchObject({ type: "image", width: 45, height: 11.25 }); // 90 × 0.5, ratio 4:1
    expect(s.selectedId).toBe("logo");
    expect(isInside(rotatedBounds(img), safeRect(AREA))).toBe(true);
  });

  it("limits a tall image by height instead", () => {
    const s = run(createEditorState(AREA), {
      type: "add-image",
      id: "tall",
      assetPath: "u1/tall.png",
      naturalWidthPx: 100,
      naturalHeightPx: 400,
    });
    expect(s.doc.elements[0]).toMatchObject({ height: 25, width: 6.25 }); // 50 × 0.5, ratio 1:4
  });

  it("removes the selected element and clears the selection", () => {
    const s = run(withText(), { type: "remove", id: "a" });
    expect(s.doc.elements).toEqual([]);
    expect(s.selectedId).toBeNull();
  });

  it("ignores updates to unknown elements", () => {
    const s = withText();
    expect(run(s, { type: "update", id: "nope", patch: { x: 1 } })).toBe(s);
  });
});

describe("createEditorState", () => {
  it("reuses a draft made for the same print area", () => {
    const draft = { ...emptyDesign(AREA), elements: [first(withText())] };
    expect(createEditorState(AREA, draft).doc).toBe(draft);
  });

  it("loads a draft through the reducer and resets history", () => {
    const draft = { ...emptyDesign(AREA), elements: [first(withText())] };
    const s = run(withText(), { type: "load", doc: draft });
    expect(s.doc).toBe(draft);
    expect(s.past).toEqual([]);
  });

  it("starts fresh when the size changed since the draft", () => {
    const draft = emptyDesign({ ...AREA, widthMm: 80 });
    expect(createEditorState(AREA, draft).doc.canvas.widthMm).toBe(100);
  });
});
