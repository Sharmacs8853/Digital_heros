import { describe, expect, it } from "vitest";
import { CsvError, parseCsv } from "./csv";
import type { DesignDocument, TextElement } from "./schema";
import type { MeasureText } from "./text-fit";
import { checkVariableData } from "./variable-data";

describe("parseCsv", () => {
  it("reads a simple file", () => {
    expect(parseCsv("bib_number,name\n101,Asha\n102,Ravi\n")).toEqual({
      columns: ["bib_number", "name"],
      rows: [
        { bib_number: "101", name: "Asha" },
        { bib_number: "102", name: "Ravi" },
      ],
    });
  });

  it("handles Excel output: BOM, CRLF, quotes, commas and escaped quotes", () => {
    const csv = '﻿bib,name\r\n7,"Rao, Asha"\r\n8,"The ""Rocket"""\r\n';
    expect(parseCsv(csv).rows).toEqual([
      { bib: "7", name: "Rao, Asha" },
      { bib: "8", name: 'The "Rocket"' },
    ]);
  });

  it("keeps line breaks inside quotes and skips blank lines", () => {
    expect(parseCsv('a,b\n1,"x\ny"\n\n2,z').rows).toEqual([
      { a: "1", b: "x\ny" },
      { a: "2", b: "z" },
    ]);
  });

  it.each([
    ["", "The CSV is empty"],
    ["a,b\n", "The CSV has a header but no rows"],
    ["a,a\n1,2", 'Column "a" appears twice'],
    ["a,b\n1", "Row 1 has 1 values but the header has 2"],
    ['a\n"open', "A quoted value is never closed"],
    [`a\n${"x".repeat(201)}`, 'Row 1, "a" is longer than 200 characters'],
  ])("rejects %j", (csv, message) => {
    expect(() => parseCsv(csv)).toThrow(new CsvError(message));
  });

  it("limits the number of rows", () => {
    const csv = `n\n${Array.from({ length: 1001 }, (_, i) => i).join("\n")}`;
    expect(() => parseCsv(csv)).toThrow("Too many rows: 1001 (max 1000)");
  });
});

describe("checkVariableData", () => {
  const mono: MeasureText = (line, font) => Array.from(line).length * 0.6 * font.sizeMm;
  const text = (id: string, value: string): TextElement => ({
    id,
    type: "text",
    x: 10,
    y: 10,
    width: 50,
    height: 20,
    rotation: 0,
    locked: false,
    text: value,
    fontFamily: "inter",
    fontWeight: 700,
    fontSizePt: 36,
    tracking: 0,
    lineHeight: 1.2,
    align: "center",
    color: "#000000",
    fit: { shrinkToFit: true, minFontSizePt: 12, maxFontSizePt: 72, minTracking: -50 },
  });
  const doc: DesignDocument = {
    version: 1,
    canvas: { widthMm: 100, heightMm: 60, bleedMm: 3, safeMarginMm: 5, background: "#FFFFFF" },
    elements: [text("num", "{{bib_number}}"), text("title", "CITY RUN")],
  };

  it("accepts rows that fit", () => {
    expect(
      checkVariableData(doc, { columns: ["bib_number"], rows: [{ bib_number: "101" }] }, mono),
    ).toEqual([]);
  });

  it("reports a missing column once", () => {
    expect(checkVariableData(doc, { columns: ["number"], rows: [{ number: "1" }] }, mono)).toEqual([
      { row: null, message: 'The CSV needs a column named "bib_number"' },
    ]);
  });

  it("reports empty values and rows that can't fit, with row numbers", () => {
    const issues = checkVariableData(
      doc,
      {
        columns: ["bib_number"],
        rows: [{ bib_number: "1" }, { bib_number: "" }, { bib_number: "9".repeat(40) }],
      },
      mono,
    );
    expect(issues.map((i) => i.row)).toEqual([2, 3]);
    expect(issues[0]?.message).toBe('Row 2: "bib_number" is empty');
    expect(issues[1]?.message).toMatch(/^Row 3: .* doesn’t fit, even at 12 pt$/);
  });
});
