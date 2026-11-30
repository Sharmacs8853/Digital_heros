import type { DesignDocument } from "./schema";
import { fitText, type MeasureText } from "./text-fit";

/**
 * Variable data (PRD §7): text elements may contain {{field}} placeholders, e.g.
 * "{{bib_number}}" or "{{first_name}} {{last_name}}". The CSV merge renders one
 * artwork per row by applying that row's values, then re-fitting each text box.
 */

const FIELD_PATTERN = /\{\{\s*([A-Za-z][A-Za-z0-9_]*)\s*\}\}/g;

/** Field names used by a design, in first-seen order (= the CSV columns it needs). */
export function extractFields(doc: DesignDocument): string[] {
  const fields = new Set<string>();
  for (const el of doc.elements) {
    if (el.type !== "text") continue;
    for (const match of el.text.matchAll(FIELD_PATTERN)) fields.add(match[1]!);
  }
  return [...fields];
}

/**
 * Fill placeholders from one record. Matching is case-sensitive; a field missing
 * from the record becomes "" and is reported, so the caller can reject or warn.
 */
export function applyRecord(
  doc: DesignDocument,
  record: Readonly<Record<string, string>>,
): { doc: DesignDocument; missing: string[] } {
  const missing = new Set<string>();
  const elements = doc.elements.map((el) => {
    if (el.type !== "text") return el;
    const text = el.text.replace(FIELD_PATTERN, (_match, field: string) => {
      const value = record[field];
      if (value === undefined) {
        missing.add(field);
        return "";
      }
      return value;
    });
    return text === el.text ? el : { ...el, text };
  });
  return { doc: { ...doc, elements }, missing: [...missing] };
}

export type VariableDataIssue = Readonly<{ row: number | null; message: string }>;

const MAX_REPORTED_ISSUES = 25;

/**
 * Check CSV rows against a design BEFORE anything is printed:
 *  - every {{field}} the design uses has a column,
 *  - no row leaves a field empty,
 *  - every row's text fits its box (after shrink-to-fit / tracking rules).
 * Returns at most 25 issues (enough to fix the file without flooding the screen).
 */
export function checkVariableData(
  doc: DesignDocument,
  data: { columns: readonly string[]; rows: readonly Readonly<Record<string, string>>[] },
  measure: MeasureText,
): VariableDataIssue[] {
  const fields = extractFields(doc);
  const missingColumns = fields.filter((f) => !data.columns.includes(f));
  if (missingColumns.length > 0) {
    return [
      {
        row: null,
        message: `The CSV needs ${missingColumns.length === 1 ? "a column" : "columns"} named ${missingColumns.map((c) => `"${c}"`).join(", ")}`,
      },
    ];
  }

  const issues: VariableDataIssue[] = [];
  const templated = new Set(
    doc.elements.filter((e) => e.type === "text" && /\{\{/.test(e.text)).map((e) => e.id),
  );

  data.rows.forEach((record, i) => {
    if (issues.length >= MAX_REPORTED_ISSUES) return;
    const row = i + 1;
    const empty = fields.filter((f) => (record[f] ?? "").trim() === "");
    if (empty.length > 0) {
      issues.push({
        row,
        message: `Row ${row}: ${empty.map((f) => `"${f}"`).join(", ")} is empty`,
      });
      return;
    }
    for (const el of applyRecord(doc, record).doc.elements) {
      if (el.type !== "text" || !templated.has(el.id)) continue;
      const fit = fitText(el, measure);
      if (!fit.fits) {
        issues.push({
          row,
          message: `Row ${row}: "${el.text}" doesn’t fit, even at ${fit.fontSizePt} pt`,
        });
        break;
      }
    }
  });
  return issues;
}
