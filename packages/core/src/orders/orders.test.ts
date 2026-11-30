import { describe, expect, it } from "vitest";
import { formatOrderNumber, isPlacedOrder, ORDER_PIPELINE, printFileName } from "./orders";
import { proofDecisionSchema } from "./proofs";

describe("proofDecisionSchema", () => {
  it("accepts an approval without a comment", () => {
    expect(proofDecisionSchema.safeParse({ decision: "approve" }).success).toBe(true);
  });

  it("requires a comment when asking for changes", () => {
    const result = proofDecisionSchema.safeParse({ decision: "request_changes", comment: "   " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Tell us what should change");
  });

  it("rejects unknown decisions", () => {
    expect(proofDecisionSchema.safeParse({ decision: "maybe" }).success).toBe(false);
  });
});

describe("orders", () => {
  it("formats the order number", () => {
    expect(formatOrderNumber(1001)).toBe("DH-001001");
    expect(formatOrderNumber(1234567)).toBe("DH-1234567");
  });

  it("follows the PRD pipeline order", () => {
    expect(ORDER_PIPELINE).toEqual([
      "quote",
      "order",
      "artwork",
      "proof",
      "production",
      "completed",
    ]);
  });

  it("names print files OrderID_ProductType_Date_Output (PRD §7)", () => {
    const base = {
      orderNumber: 1001,
      productSlug: "custom-stickers",
      paidAt: "2026-11-28T10:15:00Z",
    };
    expect(printFileName({ ...base, lineNo: 1, ext: "pdf" })).toBe(
      "DH-001001_custom-stickers_20261128_L1.pdf",
    );
    expect(printFileName({ ...base, lineNo: 2, row: 42, ext: "png" })).toBe(
      "DH-001001_custom-stickers_20261128_L2-R0042.png",
    );
  });

  it("hides unpaid and cancelled checkouts from order history", () => {
    expect(isPlacedOrder("quote")).toBe(false);
    expect(isPlacedOrder("cancelled")).toBe(false);
    expect(isPlacedOrder("order")).toBe(true);
    expect(isPlacedOrder("completed")).toBe(true);
  });
});
