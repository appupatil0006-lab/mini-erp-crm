import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import * as productService from "../services/productService";
import { createProductSchema, stockMovementSchema, updateProductSchema } from "../validators/productValidators";

export const listProducts = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize || "20"), 10)));
  const result = await productService.listProducts({
    page,
    pageSize,
    search: req.query.search ? String(req.query.search) : undefined,
    category: req.query.category ? String(req.query.category) : undefined,
    lowStockOnly: req.query.lowStockOnly === "true",
  });
  res.json(result);
});

export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid product id");
  const product = await productService.getProductById(id);
  res.json(product);
});

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const input = createProductSchema.parse(req.body);
  const product = await productService.createProduct(input);
  res.status(201).json(product);
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid product id");
  const input = updateProductSchema.parse(req.body);
  const product = await productService.updateProduct(id, input);
  res.json(product);
});

export const addStockMovement = asyncHandler(async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw ApiError.badRequest("Invalid product id");
  const input = stockMovementSchema.parse(req.body);
  const movement = await productService.recordStockMovement(id, input, req.user!.userId);
  res.status(201).json(movement);
});
