import { z } from "zod";

export const customerTypeEnum = z.enum(["RETAIL", "WHOLESALE", "DISTRIBUTOR"]);
export const customerStatusEnum = z.enum(["LEAD", "ACTIVE", "INACTIVE"]);

export const createCustomerSchema = z.object({
  name: z.string().min(1, "Name is required").max(150),
  mobile: z.string().min(6, "Mobile number is required").max(20),
  email: z.string().email().optional().or(z.literal("")).optional(),
  businessName: z.string().max(150).optional(),
  gstNumber: z.string().max(30).optional(),
  customerType: customerTypeEnum.default("RETAIL"),
  address: z.string().optional(),
  status: customerStatusEnum.default("LEAD"),
  followUpDate: z.string().date().optional().or(z.literal("")).optional(),
  notes: z.string().optional(),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const addCustomerNoteSchema = z.object({
  note: z.string().min(1, "Note text is required"),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
