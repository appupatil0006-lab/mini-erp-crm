import dotenv from "dotenv";
dotenv.config();

import app from "./app";
import { pool } from "./db/pool";

const PORT = process.env.PORT || 4000;

async function start() {
  try {
    await pool.query("SELECT 1"); // fail fast if DB is unreachable
    // eslint-disable-next-line no-console
    console.log("Database connection OK");
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("Failed to connect to database. Check DATABASE_URL in .env", err);
    process.exit(1);
  }

  app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Mini ERP + CRM API running on http://localhost:${PORT}`);
  });
}

start();
