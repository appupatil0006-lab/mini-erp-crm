import { pool } from "../db/pool";
import { ApiError } from "../utils/ApiError";
import { CreateChallanInput, UpdateChallanInput } from "../validators/challanValidators";

async function generateChallanNumber(client: import("pg").PoolClient): Promise<string> {
  const year = new Date().getFullYear();
  const result = await client.query(
    `SELECT challan_number FROM challans WHERE challan_number LIKE $1 ORDER BY id DESC LIMIT 1`,
    [`CH-${year}-%`]
  );
  let nextSeq = 1;
  if (result.rows[0]) {
    const lastNum = result.rows[0].challan_number as string;
    const parts = lastNum.split("-");
    nextSeq = parseInt(parts[2], 10) + 1;
  }
  return `CH-${year}-${String(nextSeq).padStart(4, "0")}`;
}

interface ListParams {
  page: number;
  pageSize: number;
  status?: string;
  customerId?: number;
}

export async function listChallans(params: ListParams) {
  const { page, pageSize, status, customerId } = params;
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (status) {
    values.push(status);
    conditions.push(`c.status = $${values.length}`);
  }
  if (customerId) {
    values.push(customerId);
    conditions.push(`c.customer_id = $${values.length}`);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const countResult = await pool.query(`SELECT COUNT(*) FROM challans c ${whereClause}`, values);
  const total = parseInt(countResult.rows[0].count, 10);

  const offset = (page - 1) * pageSize;
  values.push(pageSize, offset);
  const dataResult = await pool.query(
    `SELECT c.*, cu.name as customer_name, cu.business_name as customer_business_name
     FROM challans c JOIN customers cu ON cu.id = c.customer_id
     ${whereClause}
     ORDER BY c.created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return {
    data: dataResult.rows,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getChallanById(id: number) {
  const { rows } = await pool.query(
    `SELECT c.*, cu.name as customer_name, cu.mobile as customer_mobile, cu.business_name as customer_business_name
     FROM challans c JOIN customers cu ON cu.id = c.customer_id WHERE c.id = $1`,
    [id]
  );
  if (!rows[0]) throw ApiError.notFound("Challan not found");

  const items = await pool.query(`SELECT * FROM challan_items WHERE challan_id = $1 ORDER BY id`, [id]);
  return { ...rows[0], items: items.rows };
}

// Creates a challan (Draft or Confirmed). Product data is snapshotted into
// challan_items so historical challans stay accurate. If status=CONFIRMED,
// stock is reduced atomically and cannot go negative.
export async function createChallan(input: CreateChallanInput, createdBy: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const customerCheck = await client.query(`SELECT id FROM customers WHERE id = $1`, [input.customerId]);
    if (!customerCheck.rows[0]) throw ApiError.badRequest("Customer not found");

    // Lock the relevant product rows to prevent race conditions on stock.
    const productIds = input.items.map((i) => i.productId);
    const productsResult = await client.query(
      `SELECT * FROM products WHERE id = ANY($1::int[]) FOR UPDATE`,
      [productIds]
    );
    const productsById = new Map(productsResult.rows.map((p) => [p.id, p]));

    for (const item of input.items) {
      const product = productsById.get(item.productId);
      if (!product) throw ApiError.badRequest(`Product with id ${item.productId} not found`);
    }

    if (input.status === "CONFIRMED") {
      for (const item of input.items) {
        const product = productsById.get(item.productId);
        if (product.current_stock < item.quantity) {
          throw ApiError.badRequest(
            `Insufficient stock for ${product.name} (SKU ${product.sku}). Available: ${product.current_stock}, requested: ${item.quantity}`
          );
        }
      }
    }

    const challanNumber = await generateChallanNumber(client);
    const totalQuantity = input.items.reduce((sum, i) => sum + i.quantity, 0);

    const challanResult = await client.query(
      `INSERT INTO challans (challan_number, customer_id, status, total_quantity, created_by, confirmed_at)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [
        challanNumber,
        input.customerId,
        input.status,
        totalQuantity,
        createdBy,
        input.status === "CONFIRMED" ? new Date() : null,
      ]
    );
    const challan = challanResult.rows[0];

    for (const item of input.items) {
      const product = productsById.get(item.productId);
      await client.query(
        `INSERT INTO challan_items (challan_id, product_id, product_name_snap, product_sku_snap, unit_price_snap, quantity)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [challan.id, product.id, product.name, product.sku, product.unit_price, item.quantity]
      );

      if (input.status === "CONFIRMED") {
        await client.query(`UPDATE products SET current_stock = current_stock - $1, updated_at = now() WHERE id = $2`, [
          item.quantity,
          product.id,
        ]);
        await client.query(
          `INSERT INTO stock_movements (product_id, quantity, type, reason, reference, created_by)
           VALUES ($1,$2,'OUT',$3,$4,$5)`,
          [product.id, item.quantity, `Sales challan ${challanNumber}`, challanNumber, createdBy]
        );
      }
    }

    await client.query("COMMIT");
    return getChallanById(challan.id);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Replace items on a DRAFT challan (cannot edit confirmed/cancelled challans).
export async function updateChallan(id: number, input: UpdateChallanInput) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existingResult = await client.query(`SELECT * FROM challans WHERE id = $1 FOR UPDATE`, [id]);
    const existing = existingResult.rows[0];
    if (!existing) throw ApiError.notFound("Challan not found");
    if (existing.status !== "DRAFT") {
      throw ApiError.badRequest("Only DRAFT challans can be edited. Confirm or cancel instead.");
    }

    if (input.customerId) {
      const customerCheck = await client.query(`SELECT id FROM customers WHERE id = $1`, [input.customerId]);
      if (!customerCheck.rows[0]) throw ApiError.badRequest("Customer not found");
      await client.query(`UPDATE challans SET customer_id = $1 WHERE id = $2`, [input.customerId, id]);
    }

    if (input.items) {
      const productIds = input.items.map((i) => i.productId);
      const productsResult = await client.query(`SELECT * FROM products WHERE id = ANY($1::int[])`, [productIds]);
      const productsById = new Map(productsResult.rows.map((p) => [p.id, p]));

      await client.query(`DELETE FROM challan_items WHERE challan_id = $1`, [id]);

      let totalQuantity = 0;
      for (const item of input.items) {
        const product = productsById.get(item.productId);
        if (!product) throw ApiError.badRequest(`Product with id ${item.productId} not found`);
        totalQuantity += item.quantity;
        await client.query(
          `INSERT INTO challan_items (challan_id, product_id, product_name_snap, product_sku_snap, unit_price_snap, quantity)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [id, product.id, product.name, product.sku, product.unit_price, item.quantity]
        );
      }
      await client.query(`UPDATE challans SET total_quantity = $1 WHERE id = $2`, [totalQuantity, id]);
    }

    await client.query("COMMIT");
    return getChallanById(id);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Confirms a DRAFT challan: reduces stock atomically. Fails clearly if stock is insufficient.
export async function confirmChallan(id: number, confirmedBy: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const challanResult = await client.query(`SELECT * FROM challans WHERE id = $1 FOR UPDATE`, [id]);
    const challan = challanResult.rows[0];
    if (!challan) throw ApiError.notFound("Challan not found");
    if (challan.status !== "DRAFT") throw ApiError.badRequest(`Challan is already ${challan.status}`);

    const itemsResult = await client.query(`SELECT * FROM challan_items WHERE challan_id = $1`, [id]);
    const items = itemsResult.rows;
    if (items.length === 0) throw ApiError.badRequest("Cannot confirm a challan with no items");

    const productIds = items.map((i) => i.product_id);
    const productsResult = await client.query(`SELECT * FROM products WHERE id = ANY($1::int[]) FOR UPDATE`, [productIds]);
    const productsById = new Map(productsResult.rows.map((p) => [p.id, p]));

    for (const item of items) {
      const product = productsById.get(item.product_id);
      if (!product) throw ApiError.badRequest(`Product ${item.product_name_snap} no longer exists`);
      if (product.current_stock < item.quantity) {
        throw ApiError.badRequest(
          `Insufficient stock for ${product.name} (SKU ${product.sku}). Available: ${product.current_stock}, requested: ${item.quantity}`
        );
      }
    }

    for (const item of items) {
      await client.query(`UPDATE products SET current_stock = current_stock - $1, updated_at = now() WHERE id = $2`, [
        item.quantity,
        item.product_id,
      ]);
      await client.query(
        `INSERT INTO stock_movements (product_id, quantity, type, reason, reference, created_by)
         VALUES ($1,$2,'OUT',$3,$4,$5)`,
        [item.product_id, item.quantity, `Sales challan ${challan.challan_number}`, challan.challan_number, confirmedBy]
      );
    }

    await client.query(`UPDATE challans SET status = 'CONFIRMED', confirmed_at = now() WHERE id = $1`, [id]);

    await client.query("COMMIT");
    return getChallanById(id);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Cancels a challan. If it was CONFIRMED, stock is restored (reversal movement logged).
export async function cancelChallan(id: number, cancelledBy: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const challanResult = await client.query(`SELECT * FROM challans WHERE id = $1 FOR UPDATE`, [id]);
    const challan = challanResult.rows[0];
    if (!challan) throw ApiError.notFound("Challan not found");
    if (challan.status === "CANCELLED") throw ApiError.badRequest("Challan is already cancelled");

    if (challan.status === "CONFIRMED") {
      const itemsResult = await client.query(`SELECT * FROM challan_items WHERE challan_id = $1`, [id]);
      for (const item of itemsResult.rows) {
        await client.query(`UPDATE products SET current_stock = current_stock + $1, updated_at = now() WHERE id = $2`, [
          item.quantity,
          item.product_id,
        ]);
        await client.query(
          `INSERT INTO stock_movements (product_id, quantity, type, reason, reference, created_by)
           VALUES ($1,$2,'IN',$3,$4,$5)`,
          [item.product_id, item.quantity, `Reversal - cancelled challan ${challan.challan_number}`, challan.challan_number, cancelledBy]
        );
      }
    }

    await client.query(`UPDATE challans SET status = 'CANCELLED', cancelled_at = now() WHERE id = $1`, [id]);

    await client.query("COMMIT");
    return getChallanById(id);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
