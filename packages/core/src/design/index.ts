// Public API of the design module (shared by editor, print-file engine and mobile).
export * from "./schema";
export { constrainToSafeArea, isInside, rotatedBounds, safeRect, type Rect } from "./geometry";
export {
  fitText,
  measureBlock,
  MM_PER_PT,
  type FitResult,
  type FontSpec,
  type MeasureText,
} from "./text-fit";
export {
  effectiveDpi,
  hasBlockingIssues,
  validateDesign,
  type DesignIssue,
  type DesignIssueCode,
  type ValidateDesignOptions,
} from "./validate";
export {
  applyRecord,
  checkVariableData,
  extractFields,
  type VariableDataIssue,
} from "./variable-data";
export { CSV_LIMITS, CsvError, parseCsv, type CsvData } from "./csv";
export { layoutText, renderDesignSvg, type RenderSvgOptions, type TextLayout } from "./render-svg";
export { fromDesignSearch, toDesignSearch, type DesignLinkConfig } from "./design-link";
export {
  assetPaths,
  designConfigSchema,
  saveDesignRequestSchema,
  type DesignConfig,
  type SaveDesignRequest,
} from "./save-request";
export {
  createEditorState,
  editorReducer,
  emptyDesign,
  HISTORY_LIMIT,
  newImageElement,
  newTextElement,
  type EditorAction,
  type EditorState,
  type ElementPatch,
} from "./editor-state";
export {
  printSpecSchema,
  resolvePrintArea,
  type PrintAreaConfig,
  type PrintAreaSource,
  type PrintSpec,
} from "./print-spec";
