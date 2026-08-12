import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { loginSchema } from "../validators/authValidators";
import * as authService from "../services/authService";
import { pool } from "../db/pool";
import { ApiError } from "../utils/ApiError";

export const login = asyncHandler(async (req: Request, res: Response) => {
  const input = loginSchema.parse(req.body);
  const result = await authService.login(input.email, input.password);
  res.status(200).json(result);
});

// Returns the currently authenticated user's profile
export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw ApiError.unauthorized();
  const { rows } = await pool.query(`SELECT id, name, email, role, created_at FROM users WHERE id = $1`, [
    req.user.userId,
  ]);
  if (!rows[0]) throw ApiError.notFound("User not found");
  res.json(rows[0]);
});
