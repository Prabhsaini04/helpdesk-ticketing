import { z } from "zod";

export const assetCategorySchema = z.enum([
  "LAPTOP",
  "DESKTOP",
  "MONITOR",
  "MOBILE",
  "NETWORKING",
  "ACCESSORY",
  "SOFTWARE_LICENSE",
]);

export const assetStatusSchema = z.enum(["IN_STOCK", "ASSIGNED", "UNDER_REPAIR", "RETIRED"]);

export const createAssetSchema = z.object({
  assetTag: z.string().trim().min(1).max(64),
  category: assetCategorySchema,
  brand: z.string().trim().min(1).max(128),
  model: z.string().trim().min(1).max(128),
  serialNumber: z.string().trim().min(1).max(128),
  specs: z.string().trim().max(2000).optional().nullable(),
  status: assetStatusSchema.optional(),
  purchaseDate: z.coerce.date().optional().nullable(),
  warrantyExpiry: z.coerce.date().optional().nullable(),
});

export const updateAssetSchema = createAssetSchema.partial();

export const assignAssetSchema = z.object({
  userEmail: z.string().email(),
});
