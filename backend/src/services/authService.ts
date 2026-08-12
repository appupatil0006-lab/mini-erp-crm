import bcrypt from "bcryptjs";
import { pool } from "../db/pool";
import { ApiError } from "../utils/ApiError";
import { signToken } from "../utils/jwt";

export async function login(email: string, password: string) {
  const { rows } = await pool.query(
    `SELECT id, name, email, password_hash, role FROM users WHERE email = $1`,
    [email]
  );
  const user = rows[0];
  if (!user) throw ApiError.unauthorized("Invalid email or password");

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) throw ApiError.unauthorized("Invalid email or password");

  const token = signToken({ userId: user.id, role: user.role, email: user.email });
  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}
