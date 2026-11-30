import { z } from "zod";
import type { Enums } from "../db/database.types";

export type ProofStatus = Enums<"proof_status">;

export const PROOF_STATUS_LABELS: Record<ProofStatus, string> = {
  pending: "Waiting for your approval",
  approved: "Approved",
  changes_requested: "Changes requested",
  superseded: "Replaced by a newer version",
};

/** Body of POST /api/v1/proofs/:id/decision. A change request must say what to change. */
export const proofDecisionSchema = z
  .object({
    decision: z.enum(["approve", "request_changes"], {
      error: "decision must be approve or request_changes",
    }),
    comment: z
      .string()
      .trim()
      .max(2000, { error: "Keep the comment under 2000 characters" })
      .optional(),
  })
  .refine((d) => d.decision === "approve" || (d.comment ?? "").length > 0, {
    error: "Tell us what should change",
    path: ["comment"],
  });

export type ProofDecision = z.infer<typeof proofDecisionSchema>;
