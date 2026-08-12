import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

interface Item {
  id: number;
  product_name_snap: string;
  product_sku_snap: string;
  unit_price_snap: string;
  quantity: number;
}

interface ChallanDetail {
  id: number;
  challan_number: string;
  customer_name: string;
  customer_business_name: string | null;
  customer_mobile: string;
  status: string;
  total_quantity: number;
  created_at: string;
  confirmed_at: string | null;
  cancelled_at: string | null;
  items: Item[];
}

export function ChallanDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [challan, setChallan] = useState<ChallanDetail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const canConfirm = user?.role === "ADMIN" || user?.role === "SALES" || user?.role === "WAREHOUSE";
  const canCancel = user?.role === "ADMIN" || user?.role === "SALES";

  async function load() {
    const res = await api.get(`/challans/${id}`);
    setChallan(res.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleConfirm() {
    setError("");
    setBusy(true);
    try {
      await api.post(`/challans/${id}/confirm`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!confirm("Cancel this challan? If confirmed, stock will be restored.")) return;
    setError("");
    setBusy(true);
    try {
      await api.post(`/challans/${id}/cancel`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!challan) return <div>Loading...</div>;

  const totalAmount = challan.items.reduce((sum, i) => sum + Number(i.unit_price_snap) * i.quantity, 0);

  return (
    <div>
      <div className="print-header">
        <h2 style={{ margin: 0 }}>MINI ERP + CRM OPERATIONS PORTAL</h2>
        <p style={{ margin: "4px 0", color: "#666" }}>Wholesale & Distribution Delivery Challan / Invoice</p>
      </div>

      <div className="page-header">
        <h1>{challan.challan_number}</h1>
        <div className="btn-group">
          <button className="btn-ghost" onClick={() => window.print()}>
            🖨️ Export PDF / Print
          </button>
          {challan.status === "DRAFT" && (
            <button className="btn-ghost" onClick={() => navigate(`/challans/${id}/edit`)}>
              Edit
            </button>
          )}
          {challan.status === "DRAFT" && canConfirm && (
            <button className="btn-primary" disabled={busy} onClick={handleConfirm}>
              Confirm Challan
            </button>
          )}
          {challan.status !== "CANCELLED" && canCancel && (
            <button className="btn-ghost" disabled={busy} onClick={handleCancel}>
              Cancel Challan
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="detail-card">
        <dl>
          <dt>Customer</dt>
          <dd>
            {challan.customer_name} {challan.customer_business_name && `(${challan.customer_business_name})`} —{" "}
            {challan.customer_mobile}
          </dd>
          <dt>Status</dt>
          <dd>
            <span className={`badge badge-${challan.status.toLowerCase()}`}>{challan.status}</span>
          </dd>
          <dt>Created</dt>
          <dd>{new Date(challan.created_at).toLocaleString()}</dd>
          {challan.confirmed_at && (
            <>
              <dt>Confirmed</dt>
              <dd>{new Date(challan.confirmed_at).toLocaleString()}</dd>
            </>
          )}
          {challan.cancelled_at && (
            <>
              <dt>Cancelled</dt>
              <dd>{new Date(challan.cancelled_at).toLocaleString()}</dd>
            </>
          )}
        </dl>
      </div>

      <div className="table-wrap" style={{ marginTop: "1rem" }}>
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>SKU</th>
              <th>Unit Price</th>
              <th>Qty</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {challan.items.map((item) => (
              <tr key={item.id}>
                <td>{item.product_name_snap}</td>
                <td>{item.product_sku_snap}</td>
                <td>₹{Number(item.unit_price_snap).toFixed(2)}</td>
                <td>{item.quantity}</td>
                <td>₹{(Number(item.unit_price_snap) * item.quantity).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}></td>
              <td>
                <strong>{challan.total_quantity}</strong>
              </td>
              <td>
                <strong>₹{totalAmount.toFixed(2)}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
