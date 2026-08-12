import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../../api/client";

interface Customer {
  id: number;
  name: string;
  business_name: string | null;
}

interface Product {
  id: number;
  name: string;
  sku: string;
  unit_price: string;
  current_stock: number;
}

interface LineItem {
  productId: number;
  quantity: number;
}

export function ChallanForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState<number | "">("");
  const [items, setItems] = useState<LineItem[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/customers", { params: { pageSize: 100 } }).then((res) => setCustomers(res.data.data));
    api.get("/products", { params: { pageSize: 100 } }).then((res) => setProducts(res.data.data));
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/challans/${id}`).then((res) => {
      const c = res.data;
      if (c.status !== "DRAFT") {
        setError("Only draft challans can be edited.");
        return;
      }
      setCustomerId(c.customer_id);
      setItems(c.items.map((it: { product_id: number; quantity: number }) => ({ productId: it.product_id, quantity: it.quantity })));
    });
  }, [id, isEdit]);

  function addLine() {
    setItems((prev) => [...prev, { productId: 0, quantity: 1 }]);
  }

  function updateLine(index: number, patch: Partial<LineItem>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function removeLine(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function productById(id: number) {
    return products.find((p) => p.id === id);
  }

  async function submit(status: "DRAFT" | "CONFIRMED") {
    setError("");
    if (!customerId) {
      setError("Please select a customer");
      return;
    }
    const validItems = items.filter((i) => i.productId && i.quantity > 0);
    if (validItems.length === 0) {
      setError("Add at least one product with a quantity");
      return;
    }
    setSaving(true);
    try {
      if (isEdit) {
        await api.put(`/challans/${id}`, { customerId, items: validItems });
        if (status === "CONFIRMED") {
          await api.post(`/challans/${id}/confirm`);
        }
        navigate(`/challans/${id}`);
      } else {
        const res = await api.post("/challans", { customerId, items: validItems, status });
        navigate(`/challans/${res.data.id}`);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const totalQty = items.reduce((sum, i) => sum + (i.quantity || 0), 0);

  return (
    <div>
      <div className="page-header">
        <h1>{isEdit ? "Edit Sales Challan" : "New Sales Challan"}</h1>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-card">
        <label>
          Customer *
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Select a customer...</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.business_name ? `${c.name} (${c.business_name})` : c.name}
              </option>
            ))}
          </select>
        </label>

        <h3 style={{ marginTop: "1.5rem" }}>Products</h3>
        <div className="line-items">
          {items.map((item, index) => {
            const product = productById(item.productId);
            const insufficient = product ? item.quantity > product.current_stock : false;
            return (
              <div className="line-item-row" key={index}>
                <select
                  value={item.productId || ""}
                  onChange={(e) => updateLine(index, { productId: Number(e.target.value) })}
                >
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — stock: {p.current_stock}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) => updateLine(index, { quantity: Number(e.target.value) })}
                  className={insufficient ? "input-warning" : ""}
                />
                <div className="line-item-amount">
                  {product ? `₹${(Number(product.unit_price) * item.quantity).toFixed(2)}` : "-"}
                </div>
                {insufficient && <span className="text-danger" style={{ fontSize: "0.8rem" }}>Insufficient stock</span>}
                <button type="button" className="btn-link btn-link-danger" onClick={() => removeLine(index)}>
                  Remove
                </button>
              </div>
            );
          })}
        </div>
        <button type="button" className="btn-secondary" onClick={addLine}>
          + Add Product Line
        </button>

        <div className="challan-total">Total Quantity: {totalQty}</div>

        <div className="form-actions">
          <button type="button" className="btn-ghost" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="button" className="btn-secondary" disabled={saving} onClick={() => submit("DRAFT")}>
            Save as Draft
          </button>
          <button type="button" className="btn-primary" disabled={saving} onClick={() => submit("CONFIRMED")}>
            {saving ? "Saving..." : "Save & Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
