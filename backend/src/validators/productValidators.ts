import { z } from "zod";

export const createProductSchema = z.object({
  name: z.string().min(1, "Name is required").max(150),
  sku: z.string().min(1, "SKU is required").max(50),
  category: z.string().max(100).optional(),
  unitPrice: z.number().nonnegative("Unit price cannot be negative"),
  currentStock: z.number().int().nonnegative().default(0),
  minStockAlert: z.number().int().nonnegative().default(0),
  location: z.string().max(100).optional(),
  imageUrl: z.string().or(z.literal("")).optional(),
});

export const updateProductSchema = createProductSchema.partial().omit({ currentStock: true });

export const stockMovementSchema = z.object({
  quantity: z.number().int().positive("Quantity must be greater than 0"),
  type: z.enum(["IN", "OUT"]),
  reason: z.string().min(1, "Reason is required").max(255),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type StockMovementInput = z.infer<typeof stockMovementSchema>;
