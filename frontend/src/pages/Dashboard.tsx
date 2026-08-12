import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface Summary {
  customers: number;
  products: number;
  lowStock: number;
  draftChallans: number;
  confirmedChallans: number;
}

export function Dashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    async function load() {
      const [customersRes, productsRes, lowStockRes, draftRes, confirmedRes] = await Promise.all([
        api.get("/customers", { params: { pageSize: 1 } }),
        api.get("/products", { params: { pageSize: 1 } }),
        api.get("/products", { params: { pageSize: 1, lowStockOnly: true } }),
        api.get("/challans", { params: { pageSize: 1, status: "DRAFT" } }),
        api.get("/challans", { params: { pageSize: 1, status: "CONFIRMED" } }),
      ]);
      setSummary({
        customers: customersRes.data.pagination.total,
        products: productsRes.data.pagination.total,
        lowStock: lowStockRes.data.pagination.total,
        draftChallans: draftRes.data.pagination.total,
        confirmedChallans: confirmedRes.data.pagination.total,
      });
    }
    load();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Welcome, {user?.name}</h1>
          <p className="text-muted">Role: {user?.role}</p>
        </div>
      </div>

      <div className="stat-grid">
        <Link to="/customers" className="stat-card">
          <div className="stat-value">{summary?.customers ?? "-"}</div>
          <div className="stat-label">Customers</div>
        </Link>
        <Link to="/products" className="stat-card">
          <div className="stat-value">{summary?.products ?? "-"}</div>
          <div className="stat-label">Products</div>
        </Link>
        <Link to="/products?lowStockOnly=true" className="stat-card stat-card-warning">
          <div className="stat-value">{summary?.lowStock ?? "-"}</div>
          <div className="stat-label">Low Stock Alerts</div>
        </Link>
        <Link to="/challans?status=DRAFT" className="stat-card">
          <div className="stat-value">{summary?.draftChallans ?? "-"}</div>
          <div className="stat-label">Draft Challans</div>
        </Link>
        <Link to="/challans?status=CONFIRMED" className="stat-card">
          <div className="stat-value">{summary?.confirmedChallans ?? "-"}</div>
          <div className="stat-label">Confirmed Challans</div>
        </Link>
      </div>
    </div>
  );
}
