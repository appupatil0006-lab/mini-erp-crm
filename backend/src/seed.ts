import bcrypt from "bcryptjs";
import dotenv from "dotenv";
dotenv.config();

import { pool } from "./db/pool";

async function seed() {
  console.log("Seeding database...");

  const users = [
    { name: "Admin User", email: "admin@erp.test", password: "Admin@123", role: "ADMIN" },
    { name: "Sales User", email: "sales@erp.test", password: "Sales@123", role: "SALES" },
    { name: "Warehouse User", email: "warehouse@erp.test", password: "Warehouse@123", role: "WAREHOUSE" },
    { name: "Accounts User", email: "accounts@erp.test", password: "Accounts@123", role: "ACCOUNTS" },
  ];

  const userIds: Record<string, number> = {};

  for (const u of users) {
    const hash = await bcrypt.hash(u.password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
       RETURNING id, role`,
      [u.name, u.email, hash, u.role]
    );
    userIds[u.role] = result.rows[0].id;
    console.log(`  User ready: ${u.email} / ${u.password} (${u.role})`);
  }

  // Sample products
  const products = [
    { name: "Steel Pipe 2 inch", sku: "SP-2IN", category: "Pipes", unitPrice: 450, currentStock: 200, minStockAlert: 20, location: "Warehouse A" },
    { name: "PVC Fitting Elbow", sku: "PVC-ELB", category: "Fittings", unitPrice: 25, currentStock: 500, minStockAlert: 50, location: "Warehouse A" },
    { name: "Copper Wire 1.5mm", sku: "CW-1.5", category: "Electrical", unitPrice: 120, currentStock: 15, minStockAlert: 20, location: "Warehouse B" },
  ];
  const productIds: number[] = [];
  for (const p of products) {
    const result = await pool.query(
      `INSERT INTO products (name, sku, category, unit_price, current_stock, min_stock_alert, location)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (sku) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [p.name, p.sku, p.category, p.unitPrice, p.currentStock, p.minStockAlert, p.location]
    );
    productIds.push(result.rows[0].id);
  }
  console.log(`  Seeded ${products.length} sample products`);

  // Sample customer
  const customerResult = await pool.query(
    `INSERT INTO customers (name, mobile, email, business_name, customer_type, address, status, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING id`,
    [
      "Rajesh Traders",
      "9876543210",
      "rajesh@traders.test",
      "Rajesh Traders Pvt Ltd",
      "WHOLESALE",
      "MG Road, Vadodara, Gujarat",
      "ACTIVE",
      userIds["SALES"],
    ]
  );
  console.log(`  Seeded 1 sample customer (id=${customerResult.rows[0].id})`);

  console.log("Seed complete.");
  await pool.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
