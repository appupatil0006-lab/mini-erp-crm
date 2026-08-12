import { Pool } from "pg";
import dotenv from "dotenv";

dotenv.config();

if (!process.env.DATABASE_URL) {
  // eslint-disable-next-line no-console
  console.warn("WARNING: DATABASE_URL is not set. Check your .env file.");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Most free Postgres hosts (Neon/Supabase/Render) require SSL.
  ssl:
    process.env.NODE_ENV === "production" || process.env.DATABASE_URL?.includes("sslmode=require")
      ? { rejectUnauthorized: false }
      : undefined,
});

pool.on("error", (err) => {
  // eslint-disable-next-line no-console
  console.error("Unexpected database pool error", err);
});
