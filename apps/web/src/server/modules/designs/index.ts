// Public API of the designs module. Other code imports only from here.
export {
  MAX_ASSET_BYTES,
  signAssetUrls,
  uploadDesignAsset,
  type UploadedAsset,
} from "./assets.service";
export { DesignNotFoundError, InvalidDesignError } from "./designs.errors";
export { designErrorResponse } from "./designs.http";
export {
  findDesignById,
  listDesigns,
  type DesignSummary,
  type SavedDesign,
} from "./designs.repository";
export {
  resolveDesignContext,
  saveDesign,
  type DesignContext,
  type SaveDesignResult,
} from "./designs.service";
