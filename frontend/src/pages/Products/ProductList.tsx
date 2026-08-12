import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

interface Product {
  id: number;
  name: string;
  sku: string;
  category: string | null;
  unit_price: string;
  current_stock: number;
  min_stock_alert: number;
  location: string | null;
  image_url?: string | null;
}

const emptyForm = { name: "", sku: "", category: "", unitPrice: "", currentStock: "0", minStockAlert: "0", location: "", imageUrl: "" };

export function ProductList() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "WAREHOUSE";
  const [params, setParams] = useSearchParams();

  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(params.get("lowStockOnly") === "true");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [movementFor, setMovementFor] = useState<Product | null>(null);
  const [movement, setMovement] = useState({ quantity: "", type: "IN", reason: "" });
  const [movementError, setMovementError] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/products", {
        params: { search: search || undefined, lowStockOnly: lowStockOnly || undefined, page, pageSize: 15 },
      });
      setProducts(res.data.data);
      setTotalPages(res.data.pagination.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, lowStockOnly, page]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api.post("/products", {
        name: form.name,
        sku: form.sku,
        category: form.category || undefined,
        unitPrice: parseFloat(form.unitPrice || "0"),
        currentStock: parseInt(form.currentStock || "0", 10),
        minStockAlert: parseInt(form.minStockAlert || "0", 10),
        location: form.location || undefined,
        imageUrl: form.imageUrl || undefined,
      });
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleMovement(e: React.FormEvent) {
    e.preventDefault();
    if (!movementFor) return;
    setMovementError("");
    try {
      await api.post(`/products/${movementFor.id}/stock`, {
        quantity: parseInt(movement.quantity, 10),
        type: movement.type,
        reason: movement.reason,
      });
      setMovementFor(null);
      setMovement({ quantity: "", type: "IN", reason: "" });
      await load();
    } catch (err) {
      setMovementError(getErrorMessage(err));
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Products & Inventory</h1>
        {canManage && (
          <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Cancel" : "+ Add Product"}
          </button>
        )}
      </div>

      {showForm && (
        <form className="form-card" onSubmit={handleCreate}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-grid">
            <label>
              Name *
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </label>
            <label>
              SKU / Code *
              <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
            </label>
            <label>
              Category
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </label>
            <label>
              Unit Price *
              <input
                type="number"
                step="0.01"
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                required
              />
            </label>
            <label>
              Opening Stock
              <input
                type="number"
                value={form.currentStock}
                onChange={(e) => setForm({ ...form, currentStock: e.target.value })}
              />
            </label>
            <label>
              Min Stock Alert
              <input
                type="number"
                value={form.minStockAlert}
                onChange={(e) => setForm({ ...form, minStockAlert: e.target.value })}
              />
            </label>
            <label>
              Warehouse / Location
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </label>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save Product"}
            </button>
          </div>
        </form>
      )}

      <div className="toolbar">
        <input
          className="search-input"
          placeholder="Search by name or SKU..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(e) => {
              setPage(1);
              setLowStockOnly(e.target.checked);
              setParams(e.target.checked ? { lowStockOnly: "true" } : {});
            }}
          />
          Low stock only
        </label>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>SKU</th>
              <th>Category</th>
              <th>Unit Price</th>
              <th>Stock</th>
              <th>Location</th>
              {canManage && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7}>Loading...</td>
              </tr>
            )}
            {!loading && products.length === 0 && (
              <tr>
                <td colSpan={7}>No products found.</td>
              </tr>
            )}
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{p.sku}</td>
                <td>{p.category || "-"}</td>
                <td>₹{Number(p.unit_price).toFixed(2)}</td>
                <td>
                  <span className={p.current_stock <= p.min_stock_alert ? "text-danger" : ""}>
                    {p.current_stock}
                  </span>
                  {p.current_stock <= p.min_stock_alert && <span className="badge badge-warning">LOW</span>}
                </td>
                <td>{p.location || "-"}</td>
                {canManage && (
                  <td>
                    <button className="btn-link" onClick={() => setMovementFor(p)}>
                      Adjust Stock
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pagination">
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          Prev
        </button>
        <span>
          Page {page} of {totalPages}
        </span>
        <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>

      {movementFor && (
        <div className="modal-backdrop" onClick={() => setMovementFor(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Adjust Stock: {movementFor.name}</h3>
            {movementError && <div className="alert alert-error">{movementError}</div>}
            <form onSubmit={handleMovement}>
              <label>
                Movement Type
                <select value={movement.type} onChange={(e) => setMovement({ ...movement, type: e.target.value })}>
                  <option value="IN">Stock IN</option>
                  <option value="OUT">Stock OUT</option>
                </select>
              </label>
              <label>
                Quantity
                <input
                  type="number"
                  min={1}
                  value={movement.quantity}
                  onChange={(e) => setMovement({ ...movement, quantity: e.target.value })}
                  required
                />
              </label>
              <label>
                Reason
                <input
                  value={movement.reason}
                  onChange={(e) => setMovement({ ...movement, reason: e.target.value })}
                  placeholder="e.g. Purchase received, damage write-off"
                  required
                />
              </label>
              <div className="form-actions">
                <button type="button" className="btn-ghost" onClick={() => setMovementFor(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
