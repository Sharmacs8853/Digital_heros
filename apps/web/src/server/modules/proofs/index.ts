// Public API of the proofs module (PRD §8).
export {
  createProof,
  decideProof,
  getOrderProofs,
  submitUpdatedArtwork,
  type LineProofs,
  type ProofLogEntry,
  type ProofView,
} from "./proofs.service";
export { proofsErrorResponse } from "./proofs.http";
export {
  getOrderVariableData,
  uploadVariableData,
  type VariableDataSummary,
} from "./variable-data.service";
