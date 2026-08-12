import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import * as challanService from "../services/challanService";
import { createChallanSchema, updateChallanSchema } from "../validators/challanValidators";

export const listChallans = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize || "20"), 10)));
  const result = await challanService.listChallans({
    page,
    pageSize,
    status: req.query.status ? String(req.query.status) : undefined,
    customerId: req.query.customerId ? parseInt(String(req.query.customerId), 10) : undefined,
  });
  res.json(result);
});

export const getChallan = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid challan id");
  const challan = await challanService.getChallanById(id);
  res.json(challan);
});

export const createChallan = asyncHandler(async (req: Request, res: Response) => {
  const input = createChallanSchema.parse(req.body);
  const challan = await challanService.createChallan(input, req.user!.userId);
  res.status(201).json(challan);
});

export const updateChallan = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid challan id");
  const input = updateChallanSchema.parse(req.body);
  const challan = await challanService.updateChallan(id, input);
  res.json(challan);
});

export const confirmChallan = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid challan id");
  const challan = await challanService.confirmChallan(id, req.user!.userId);
  res.json(challan);
});

export const cancelChallan = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid challan id");
  const challan = await challanService.cancelChallan(id, req.user!.userId);
  res.json(challan);
});
