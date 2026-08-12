import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

interface Challan {
  id: number;
  challan_number: string;
  customer_name: string;
  customer_business_name: string | null;
  status: string;
  total_quantity: number;
  created_at: string;
}

export function ChallanList() {
  const { user } = useAuth();
  const canCreate = user?.role === "ADMIN" || user?.role === "SALES";
  const canConfirm = user?.role === "ADMIN" || user?.role === "SALES" || user?.role === "WAREHOUSE";
  const canCancel = user?.role === "ADMIN" || user?.role === "SALES";

  const [params] = useSearchParams();
  const [challans, setChallans] = useState<Challan[]>([]);
  const [status, setStatus] = useState(params.get("status") || "");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get("/challans", { params: { status: status || undefined, page, pageSize: 15 } });
      setChallans(res.data.data);
      setTotalPages(res.data.pagination.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page]);

  async function handleConfirm(id: number) {
    setError("");
    setBusyId(id);
    try {
      await api.post(`/challans/${id}/confirm`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancel(id: number) {
    if (!confirm("Cancel this challan? If confirmed, stock will be restored.")) return;
    setError("");
    setBusyId(id);
    try {
      await api.post(`/challans/${id}/cancel`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Sales Challans</h1>
        {canCreate && (
          <Link to="/challans/new" className="btn-primary">
            + New Challan
          </Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="toolbar">
        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Challan #</th>
              <th>Customer</th>
              <th>Total Qty</th>
              <th>Status</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6}>Loading...</td>
              </tr>
            )}
            {!loading && challans.length === 0 && (
              <tr>
                <td colSpan={6}>No challans found.</td>
              </tr>
            )}
            {challans.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link to={`/challans/${c.id}`}>{c.challan_number}</Link>
                </td>
                <td>{c.customer_business_name || c.customer_name}</td>
                <td>{c.total_quantity}</td>
                <td>
                  <span className={`badge badge-${c.status.toLowerCase()}`}>{c.status}</span>
                </td>
                <td>{new Date(c.created_at).toLocaleDateString()}</td>
                <td className="actions-cell">
                  {c.status === "DRAFT" && canConfirm && (
                    <button className="btn-link" disabled={busyId === c.id} onClick={() => handleConfirm(c.id)}>
                      Confirm
                    </button>
                  )}
                  {c.status !== "CANCELLED" && canCancel && (
                    <button className="btn-link btn-link-danger" disabled={busyId === c.id} onClick={() => handleCancel(c.id)}>
                      Cancel
                    </button>
                  )}
                </td>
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
    </div>
  );
}
