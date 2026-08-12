import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

interface Customer {
  id: number;
  name: string;
  mobile: string;
  business_name: string | null;
  customer_type: string;
  status: string;
  follow_up_date: string | null;
}

export function CustomerList() {
  const { user } = useAuth();
  const canManage = user?.role === "ADMIN" || user?.role === "SALES";

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get("/customers", { params: { search: search || undefined, status: status || undefined, page, pageSize: 15 } })
      .then((res) => {
        if (!active) return;
        setCustomers(res.data.data);
        setTotalPages(res.data.pagination.totalPages || 1);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [search, status, page]);

  return (
    <div>
      <div className="page-header">
        <h1>Customers</h1>
        {canManage && (
          <Link to="/customers/new" className="btn-primary">
            + Add Customer
          </Link>
        )}
      </div>

      <div className="toolbar">
        <input
          className="search-input"
          placeholder="Search by name, mobile, or business..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All statuses</option>
          <option value="LEAD">Lead</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Mobile</th>
              <th>Business</th>
              <th>Type</th>
              <th>Status</th>
              <th>Follow-up</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6}>Loading...</td>
              </tr>
            )}
            {!loading && customers.length === 0 && (
              <tr>
                <td colSpan={6}>No customers found.</td>
              </tr>
            )}
            {customers.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link to={`/customers/${c.id}`}>{c.name}</Link>
                </td>
                <td>{c.mobile}</td>
                <td>{c.business_name || "-"}</td>
                <td>{c.customer_type}</td>
                <td>
                  <span className={`badge badge-${c.status.toLowerCase()}`}>{c.status}</span>
                </td>
                <td>{c.follow_up_date ? new Date(c.follow_up_date).toLocaleDateString() : "-"}</td>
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
