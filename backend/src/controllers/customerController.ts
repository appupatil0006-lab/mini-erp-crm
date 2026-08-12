import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import * as customerService from "../services/customerService";
import { addCustomerNoteSchema, createCustomerSchema, updateCustomerSchema } from "../validators/customerValidators";

export const listCustomers = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize || "20"), 10)));
  const result = await customerService.listCustomers({
    page,
    pageSize,
    search: req.query.search ? String(req.query.search) : undefined,
    status: req.query.status ? String(req.query.status) : undefined,
    customerType: req.query.customerType ? String(req.query.customerType) : undefined,
  });
  res.json(result);
});

export const getCustomer = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid customer id");
  const customer = await customerService.getCustomerById(id);
  res.json(customer);
});

export const createCustomer = asyncHandler(async (req: Request, res: Response) => {
  const input = createCustomerSchema.parse(req.body);
  const customer = await customerService.createCustomer(input, req.user!.userId);
  res.status(201).json(customer);
});

export const updateCustomer = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid customer id");
  const input = updateCustomerSchema.parse(req.body);
  const customer = await customerService.updateCustomer(id, input);
  res.json(customer);
});

export const addFollowUpNote = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid customer id");
  const input = addCustomerNoteSchema.parse(req.body);
  const note = await customerService.addFollowUpNote(id, input.note, req.user!.userId);
  res.status(201).json(note);
});
