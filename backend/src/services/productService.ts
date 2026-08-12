import { pool } from "../db/pool";
import { ApiError } from "../utils/ApiError";
import { CreateProductInput, StockMovementInput, UpdateProductInput } from "../validators/productValidators";

interface ListParams {
  page: number;
  pageSize: number;
  search?: string;
  category?: string;
  lowStockOnly?: boolean;
}

export async function listProducts(params: ListParams) {
  const { page, pageSize, search, category, lowStockOnly } = params;
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (search) {
    values.push(`%${search.toLowerCase()}%`);
    conditions.push(`(LOWER(name) LIKE $${values.length} OR LOWER(sku) LIKE $${values.length})`);
  }
  if (category) {
    values.push(category);
    conditions.push(`category = $${values.length}`);
  }
  if (lowStockOnly) {
    conditions.push(`current_stock <= min_stock_alert`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const countResult = await pool.query(`SELECT COUNT(*) FROM products ${whereClause}`, values);
  const total = parseInt(countResult.rows[0].count, 10);

  const offset = (page - 1) * pageSize;
  values.push(pageSize, offset);
  const dataResult = await pool.query(
    `SELECT * FROM products ${whereClause} ORDER BY created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return {
    data: dataResult.rows,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getProductById(id: number) {
  const { rows } = await pool.query(`SELECT * FROM products WHERE id = $1`, [id]);
  if (!rows[0]) throw ApiError.notFound("Product not found");

  const movements = await pool.query(
    `SELECT sm.*, u.name as created_by_name FROM stock_movements sm
     LEFT JOIN users u ON u.id = sm.created_by
     WHERE sm.product_id = $1 ORDER BY sm.created_at DESC LIMIT 50`,
    [id]
  );
  return { ...rows[0], stockMovements: movements.rows };
}

export async function createProduct(input: CreateProductInput) {
  const { rows } = await pool.query(
    `INSERT INTO products (name, sku, category, unit_price, current_stock, min_stock_alert, location, image_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [input.name, input.sku, input.category || null, input.unitPrice, input.currentStock, input.minStockAlert, input.location || null, input.imageUrl || null]
  );
  return rows[0];
}

export async function updateProduct(id: number, input: UpdateProductInput) {
  const existing = await pool.query(`SELECT id FROM products WHERE id = $1`, [id]);
  if (!existing.rows[0]) throw ApiError.notFound("Product not found");

  const fieldMap: Record<string, unknown> = {
    name: input.name,
    sku: input.sku,
    category: input.category,
    unit_price: input.unitPrice,
    min_stock_alert: input.minStockAlert,
    location: input.location,
    image_url: input.imageUrl,
  };

  const setClauses: string[] = [];
  const values: unknown[] = [];
  for (const [col, val] of Object.entries(fieldMap)) {
    if (val !== undefined) {
      values.push(val);
      setClauses.push(`${col} = $${values.length}`);
    }
  }
  if (setClauses.length === 0) return getProductById(id);

  setClauses.push(`updated_at = now()`);
  values.push(id);

  const { rows } = await pool.query(
    `UPDATE products SET ${setClauses.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values
  );
  return rows[0];
}

// Records a stock movement AND updates current_stock atomically.
// Used directly for manual IN/OUT adjustments (e.g. purchase receipt, damage write-off).
export async function recordStockMovement(productId: number, input: StockMovementInput, createdBy: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const productResult = await client.query(`SELECT * FROM products WHERE id = $1 FOR UPDATE`, [productId]);
    const product = productResult.rows[0];
    if (!product) throw ApiError.notFound("Product not found");

    let newStock: number;
    if (input.type === "IN") {
      newStock = product.current_stock + input.quantity;
    } else {
      newStock = product.current_stock - input.quantity;
      if (newStock < 0) {
        throw ApiError.badRequest(
          `Insufficient stock for ${product.name}. Available: ${product.current_stock}, requested: ${input.quantity}`
        );
      }
    }

    await client.query(`UPDATE products SET current_stock = $1, updated_at = now() WHERE id = $2`, [newStock, productId]);

    const movement = await client.query(
      `INSERT INTO stock_movements (product_id, quantity, type, reason, created_by)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [productId, input.quantity, input.type, input.reason, createdBy]
    );

    await client.query("COMMIT");
    return movement.rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
