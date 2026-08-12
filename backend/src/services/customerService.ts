import { pool } from "../db/pool";
import { ApiError } from "../utils/ApiError";
import { CreateCustomerInput, UpdateCustomerInput } from "../validators/customerValidators";

interface ListParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  customerType?: string;
}

export async function listCustomers(params: ListParams) {
  const { page, pageSize, search, status, customerType } = params;
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (search) {
    values.push(`%${search.toLowerCase()}%`);
    conditions.push(
      `(LOWER(name) LIKE $${values.length} OR mobile LIKE $${values.length} OR LOWER(business_name) LIKE $${values.length})`
    );
  }
  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }
  if (customerType) {
    values.push(customerType);
    conditions.push(`customer_type = $${values.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const countResult = await pool.query(`SELECT COUNT(*) FROM customers ${whereClause}`, values);
  const total = parseInt(countResult.rows[0].count, 10);

  const offset = (page - 1) * pageSize;
  values.push(pageSize, offset);
  const dataResult = await pool.query(
    `SELECT * FROM customers ${whereClause} ORDER BY created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return {
    data: dataResult.rows,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getCustomerById(id: number) {
  const { rows } = await pool.query(`SELECT * FROM customers WHERE id = $1`, [id]);
  if (!rows[0]) throw ApiError.notFound("Customer not found");

  const notesResult = await pool.query(
    `SELECT cn.*, u.name as created_by_name FROM customer_notes cn
     LEFT JOIN users u ON u.id = cn.created_by
     WHERE cn.customer_id = $1 ORDER BY cn.created_at DESC`,
    [id]
  );

  return { ...rows[0], followUpNotes: notesResult.rows };
}

export async function createCustomer(input: CreateCustomerInput, createdBy: number) {
  const { rows } = await pool.query(
    `INSERT INTO customers (name, mobile, email, business_name, gst_number, customer_type, address, status, follow_up_date, notes, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [
      input.name,
      input.mobile,
      input.email || null,
      input.businessName || null,
      input.gstNumber || null,
      input.customerType,
      input.address || null,
      input.status,
      input.followUpDate || null,
      input.notes || null,
      createdBy,
    ]
  );
  return rows[0];
}

export async function updateCustomer(id: number, input: UpdateCustomerInput) {
  const existing = await pool.query(`SELECT id FROM customers WHERE id = $1`, [id]);
  if (!existing.rows[0]) throw ApiError.notFound("Customer not found");

  const fieldMap: Record<string, unknown> = {
    name: input.name,
    mobile: input.mobile,
    email: input.email,
    business_name: input.businessName,
    gst_number: input.gstNumber,
    customer_type: input.customerType,
    address: input.address,
    status: input.status,
    follow_up_date: input.followUpDate,
    notes: input.notes,
  };

  const setClauses: string[] = [];
  const values: unknown[] = [];
  for (const [col, val] of Object.entries(fieldMap)) {
    if (val !== undefined) {
      values.push(val === "" ? null : val);
      setClauses.push(`${col} = $${values.length}`);
    }
  }
  if (setClauses.length === 0) {
    return getCustomerById(id);
  }
  setClauses.push(`updated_at = now()`);
  values.push(id);

  const { rows } = await pool.query(
    `UPDATE customers SET ${setClauses.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values
  );
  return rows[0];
}

export async function addFollowUpNote(customerId: number, note: string, createdBy: number) {
  const customer = await pool.query(`SELECT id FROM customers WHERE id = $1`, [customerId]);
  if (!customer.rows[0]) throw ApiError.notFound("Customer not found");

  const { rows } = await pool.query(
    `INSERT INTO customer_notes (customer_id, note, created_by) VALUES ($1,$2,$3) RETURNING *`,
    [customerId, note, createdBy]
  );
  return rows[0];
}
