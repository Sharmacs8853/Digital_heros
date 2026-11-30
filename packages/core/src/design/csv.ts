/**
 * Small, strict CSV reader for variable data (RFC 4180): commas, "quoted" fields,
 * "" escaped quotes, quoted line breaks, CRLF or LF, and the UTF-8 BOM that Excel adds.
 * The first row is the header. Blank lines are skipped.
 */

export const CSV_LIMITS = {
  maxBytes: 512 * 1024,
  maxRows: 1000,
  maxColumns: 30,
  maxCellLength: 200,
} as const;

export type CsvData = { columns: string[]; rows: Record<string, string>[] };

export class CsvError extends Error {
  override name = "CsvError";
}

export function parseCsv(input: string): CsvData {
  if (input.length > CSV_LIMITS.maxBytes) {
    throw new CsvError(`The CSV is too big (max ${CSV_LIMITS.maxBytes / 1024} KB)`);
  }
  const text = input.replace(/^﻿/, "");
  const records = splitRecords(text).filter((r) => !(r.length === 1 && r[0]!.trim() === ""));
  const [header, ...body] = records;
  if (!header) throw new CsvError("The CSV is empty");

  const columns = header.map((c) => c.trim());
  if (columns.length > CSV_LIMITS.maxColumns) {
    throw new CsvError(`Too many columns (max ${CSV_LIMITS.maxColumns})`);
  }
  if (columns.some((c) => c === ""))
    throw new CsvError("Every column needs a name in the first row");
  const duplicate = columns.find((c, i) => columns.indexOf(c) !== i);
  if (duplicate) throw new CsvError(`Column "${duplicate}" appears twice`);
  if (body.length === 0) throw new CsvError("The CSV has a header but no rows");
  if (body.length > CSV_LIMITS.maxRows) {
    throw new CsvError(`Too many rows: ${body.length} (max ${CSV_LIMITS.maxRows})`);
  }

  const rows = body.map((cells, i) => {
    const rowNo = i + 1;
    if (cells.length !== columns.length) {
      throw new CsvError(
        `Row ${rowNo} has ${cells.length} values but the header has ${columns.length}`,
      );
    }
    const row: Record<string, string> = {};
    columns.forEach((column, c) => {
      const value = cells[c]!.trim();
      if (value.length > CSV_LIMITS.maxCellLength) {
        throw new CsvError(
          `Row ${rowNo}, "${column}" is longer than ${CSV_LIMITS.maxCellLength} characters`,
        );
      }
      row[column] = value;
    });
    return row;
  });

  return { columns, rows };
}

function splitRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === ",") {
      record.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (quoted) throw new CsvError("A quoted value is never closed");
  if (field !== "" || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records;
}
