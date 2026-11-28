// Public API of the catalog module. Other code imports only from here.
export {
  listDivisionsWithProducts,
  listProductsForAdmin,
  CatalogUnavailableError,
  type AdminCatalogProduct,
  type CatalogDivision,
  type CatalogProduct,
} from "./catalog.repository";
