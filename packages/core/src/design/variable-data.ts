import type { DesignDocument } from "./schema";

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
