import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../../api/client";

interface FormState {
  name: string;
  mobile: string;
  email: string;
  businessName: string;
  gstNumber: string;
  customerType: string;
  address: string;
  status: string;
  followUpDate: string;
  notes: string;
}

const empty: FormState = {
  name: "",
  mobile: "",
  email: "",
  businessName: "",
  gstNumber: "",
  customerType: "RETAIL",
  address: "",
  status: "LEAD",
  followUpDate: "",
  notes: "",
};

export function CustomerForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(empty);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/customers/${id}`).then((res) => {
      const c = res.data;
      setForm({
        name: c.name || "",
        mobile: c.mobile || "",
        email: c.email || "",
        businessName: c.business_name || "",
        gstNumber: c.gst_number || "",
        customerType: c.customer_type || "RETAIL",
        address: c.address || "",
        status: c.status || "LEAD",
        followUpDate: c.follow_up_date ? c.follow_up_date.slice(0, 10) : "",
        notes: c.notes || "",
      });
    });
  }, [id, isEdit]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = { ...form, followUpDate: form.followUpDate || undefined, email: form.email || undefined };
      if (isEdit) {
        await api.put(`/customers/${id}`, payload);
        navigate(`/customers/${id}`);
      } else {
        const res = await api.post("/customers", payload);
        navigate(`/customers/${res.data.id}`);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>{isEdit ? "Edit Customer" : "Add Customer"}</h1>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form className="form-card" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            Customer Name *
            <input value={form.name} onChange={(e) => update("name", e.target.value)} required />
          </label>
          <label>
            Mobile Number *
            <input value={form.mobile} onChange={(e) => update("mobile", e.target.value)} required />
          </label>
          <label>
            Email
            <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} />
          </label>
          <label>
            Business Name
            <input value={form.businessName} onChange={(e) => update("businessName", e.target.value)} />
          </label>
          <label>
            GST Number
            <input value={form.gstNumber} onChange={(e) => update("gstNumber", e.target.value)} />
          </label>
          <label>
            Customer Type
            <select value={form.customerType} onChange={(e) => update("customerType", e.target.value)}>
              <option value="RETAIL">Retail</option>
              <option value="WHOLESALE">Wholesale</option>
              <option value="DISTRIBUTOR">Distributor</option>
            </select>
          </label>
          <label>
            Status
            <select value={form.status} onChange={(e) => update("status", e.target.value)}>
              <option value="LEAD">Lead</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </label>
          <label>
            Follow-up Date
            <input type="date" value={form.followUpDate} onChange={(e) => update("followUpDate", e.target.value)} />
          </label>
          <label className="form-grid-full">
            Address
            <textarea value={form.address} onChange={(e) => update("address", e.target.value)} rows={2} />
          </label>
          <label className="form-grid-full">
            Notes
            <textarea value={form.notes} onChange={(e) => update("notes", e.target.value)} rows={2} />
          </label>
        </div>

        <div className="form-actions">
          <button type="button" className="btn-ghost" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? "Saving..." : "Save Customer"}
          </button>
        </div>
      </form>
    </div>
  );
}
