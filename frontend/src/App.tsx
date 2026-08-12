import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { CustomerList } from "./pages/Customers/CustomerList";
import { CustomerDetail } from "./pages/Customers/CustomerDetail";
import { CustomerForm } from "./pages/Customers/CustomerForm";
import { ProductList } from "./pages/Products/ProductList";
import { ChallanList } from "./pages/Challans/ChallanList";
import { ChallanForm } from "./pages/Challans/ChallanForm";
import { ChallanDetail } from "./pages/Challans/ChallanDetail";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="customers" element={<CustomerList />} />
        <Route path="customers/new" element={<CustomerForm />} />
        <Route path="customers/:id" element={<CustomerDetail />} />
        <Route path="customers/:id/edit" element={<CustomerForm />} />
        <Route path="products" element={<ProductList />} />
        <Route path="challans" element={<ChallanList />} />
        <Route path="challans/new" element={<ChallanForm />} />
        <Route path="challans/:id" element={<ChallanDetail />} />
        <Route path="challans/:id/edit" element={<ChallanForm />} />
      </Route>
    </Routes>
  );
}
