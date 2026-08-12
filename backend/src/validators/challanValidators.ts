import { z } from "zod";

export const challanItemSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().positive("Quantity must be greater than 0"),
});

export const createChallanSchema = z.object({
  customerId: z.number().int().positive(),
  items: z.array(challanItemSchema).min(1, "Add at least one product"),
  status: z.enum(["DRAFT", "CONFIRMED"]).default("DRAFT"),
});

export const updateChallanSchema = z.object({
  customerId: z.number().int().positive().optional(),
  items: z.array(challanItemSchema).min(1).optional(),
});

export type CreateChallanInput = z.infer<typeof createChallanSchema>;
export type UpdateChallanInput = z.infer<typeof updateChallanSchema>;
