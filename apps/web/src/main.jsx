import ProtectedOwnerRoute from "./components/ProtectedOwnerRoute.jsx";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import "./styles.css";
import Layout from "./components/Layout.jsx";
import EmptyState from "./components/EmptyState.jsx";
import { ToastProvider } from "./components/ui.jsx";
import Home from "./pages/Home.jsx";
import Catalog from "./pages/Catalog.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import OwnerDashboard from "./pages/OwnerDashboard.jsx";
import Cart from "./pages/Cart.jsx";
import Checkout from "./pages/Checkout.jsx";

function NotFound() {
  return (
    <div className="page py-10">
      <EmptyState
        title="Halaman ini belum tersedia."
        hint="Kembali ke Beranda untuk mulai belanja."
      >
        <Link to="/" className="btn-secondary">
          Ke Beranda
        </Link>
      </EmptyState>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          {/* Rute Pembeli (Menggunakan Layout Navbar & Footer Toko) */}
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="katalog" element={<Catalog />} />
            <Route path="keranjang" element={<Cart />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Rute Autentikasi (Tampilan penuh tanpa Navbar Toko) */}
          <Route path="masuk" element={<Login />} />
          <Route path="daftar" element={<Register />} />

          {/* Rute Dashboard Pemilik (Terpisah dari tampilan pembeli) */}
          <Route
            path="dashboard-pemilik"
            element={
              <ProtectedOwnerRoute>
                {" "}
                <OwnerDashboard />{" "}
              </ProtectedOwnerRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  </StrictMode>,
);
