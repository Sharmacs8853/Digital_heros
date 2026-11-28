import "server-only";
import {
  designConfigSchema,
  designDocumentSchema,
  type DesignConfig,
  type DesignDocument,
  type Json,
} from "@dh/core";
import type { Db } from "@/server/shared/db";
import { DesignStorageError } from "./designs.errors";

export type SavedDesign = {
  id: string;
  name: string;
  productSlug: string;
  productName: string;
  config: DesignConfig;
  document: DesignDocument;
  updatedAt: string;
};

export type DesignSummary = Omit<SavedDesign, "document" | "config"> & {
  config: DesignConfig;
};

/** Always call with the USER's client: RLS returns only their designs (admins: all). */
export async function findDesignById(db: Db, id: string): Promise<SavedDesign | null> {
  const { data, error } = await db
    .from("designs")
    .select("id, name, config, document, updated_at, products ( slug, name )")
    .eq("id", id)
    .maybeSingle();
  if (error)
    throw new DesignStorageError(`Failed to load design: ${error.message}`, { cause: error });
  if (!data || !data.products) return null;

  const config = designConfigSchema.safeParse(data.config);
  const document = designDocumentSchema.safeParse(data.document);
  if (!config.success || !document.success) {
    throw new DesignStorageError(`Design ${id} has an unreadable document`);
  }
  return {
    id: data.id,
    name: data.name,
    productSlug: data.products.slug,
    productName: data.products.name,
    config: config.data,
    document: document.data,
    updatedAt: data.updated_at,
  };
}

export async function listDesigns(db: Db, limit = 50): Promise<DesignSummary[]> {
  const { data, error } = await db
    .from("designs")
    .select("id, name, config, updated_at, products ( slug, name )")
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error)
    throw new DesignStorageError(`Failed to list designs: ${error.message}`, { cause: error });

  return data.flatMap((row) => {
    const config = designConfigSchema.safeParse(row.config);
    if (!row.products || !config.success) return [];
    return [
      {
        id: row.id,
        name: row.name,
        productSlug: row.products.slug,
        productName: row.products.name,
        config: config.data,
        updatedAt: row.updated_at,
      },
    ];
  });
}

type DesignWrite = {
  userId: string;
  productId: string;
  name: string;
  config: DesignConfig;
  document: DesignDocument;
};

export async function insertDesign(db: Db, design: DesignWrite): Promise<string> {
  const { data, error } = await db
    .from("designs")
    .insert({
      user_id: design.userId,
      product_id: design.productId,
      name: design.name,
      config: design.config as Json,
      document: design.document as unknown as Json,
    })
    .select("id")
    .single();
  if (error)
    throw new DesignStorageError(`Failed to save design: ${error.message}`, { cause: error });
  return data.id;
}

/** Returns false when no row was updated (not found, or not the caller's). */
export async function updateDesign(db: Db, id: string, design: DesignWrite): Promise<boolean> {
  const { data, error } = await db
    .from("designs")
    .update({
      name: design.name,
      config: design.config as Json,
      document: design.document as unknown as Json,
    })
    .eq("id", id)
    .eq("product_id", design.productId)
    .select("id");
  if (error)
    throw new DesignStorageError(`Failed to save design: ${error.message}`, { cause: error });
  return data.length > 0;
}
