import { FormEvent, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

interface Note {
  id: number;
  note: string;
  created_by_name: string | null;
  created_at: string;
}

interface CustomerDetail {
  id: number;
  name: string;
  mobile: string;
  email: string | null;
  business_name: string | null;
  gst_number: string | null;
  customer_type: string;
  address: string | null;
  status: string;
  follow_up_date: string | null;
  notes: string | null;
  followUpNotes: Note[];
}

export function CustomerDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "SALES";
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [newNote, setNewNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await api.get(`/customers/${id}`);
    setCustomer(res.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!newNote.trim()) return;
    setSaving(true);
    setError("");
    try {
      await api.post(`/customers/${id}/notes`, { note: newNote });
      setNewNote("");
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (!customer) return <div>Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <h1>{customer.name}</h1>
        {canManage && (
          <Link to={`/customers/${id}/edit`} className="btn-primary">
            Edit
          </Link>
        )}
      </div>

      <div className="detail-grid">
        <div className="detail-card">
          <h3>Details</h3>
          <dl>
            <dt>Mobile</dt>
            <dd>{customer.mobile}</dd>
            <dt>Email</dt>
            <dd>{customer.email || "-"}</dd>
            <dt>Business</dt>
            <dd>{customer.business_name || "-"}</dd>
            <dt>GST Number</dt>
            <dd>{customer.gst_number || "-"}</dd>
            <dt>Type</dt>
            <dd>{customer.customer_type}</dd>
            <dt>Status</dt>
            <dd>
              <span className={`badge badge-${customer.status.toLowerCase()}`}>{customer.status}</span>
            </dd>
            <dt>Follow-up Date</dt>
            <dd>{customer.follow_up_date ? new Date(customer.follow_up_date).toLocaleDateString() : "-"}</dd>
            <dt>Address</dt>
            <dd>{customer.address || "-"}</dd>
          </dl>
          {customer.notes && (
            <>
              <h4>Notes</h4>
              <p>{customer.notes}</p>
            </>
          )}
        </div>

        <div className="detail-card">
          <h3>Follow-up History</h3>
          {error && <div className="alert alert-error">{error}</div>}
          {canManage && (
            <form onSubmit={handleAddNote} className="note-form">
              <textarea
                placeholder="Log a follow-up call, visit, or note..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                rows={2}
              />
              <button type="submit" className="btn-secondary" disabled={saving}>
                {saving ? "Adding..." : "Add Note"}
              </button>
            </form>
          )}
          <ul className="note-list">
            {customer.followUpNotes.length === 0 && <li className="text-muted">No follow-up notes yet.</li>}
            {customer.followUpNotes.map((n) => (
              <li key={n.id}>
                <div className="note-text">{n.note}</div>
                <div className="note-meta">
                  {n.created_by_name || "Unknown"} &middot; {new Date(n.created_at).toLocaleString()}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
