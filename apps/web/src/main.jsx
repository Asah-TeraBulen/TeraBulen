import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import "./styles.css";
import Layout from "./components/Layout.jsx";
import ProtectedOwnerRoute from "./components/ProtectedOwnerRoute.jsx";
import { ToastProvider } from "./components/ui.jsx";
import { AuthProvider } from "./lib/AuthProvider.jsx";
import Home from "./pages/Home.jsx";
import Catalog from "./pages/Catalog.jsx";
import ProductDetail from "./pages/ProductDetail.jsx";
import Cart from "./pages/Cart.jsx";
import Checkout from "./pages/Checkout.jsx";
import PaymentQris from "./pages/PaymentQris.jsx";
import Orders from "./pages/Orders.jsx";
import OrderStatus from "./pages/OrderStatus.jsx";
import Account from "./pages/Account.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import OwnerDashboard from "./pages/OwnerDashboard.jsx";
import ConfirmEmail from "./pages/ConfirmEmail.jsx";
import Guide from "./pages/Guide.jsx";
import NotFound from "./pages/NotFound.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Rute Pembeli */}
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="katalog" element={<Catalog />} />
              <Route path="produk/:id" element={<ProductDetail />} />
              <Route path="keranjang" element={<Cart />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="pembayaran/:id" element={<PaymentQris />} />
              <Route path="pesanan" element={<Orders />} />
              <Route path="pesanan/:id" element={<OrderStatus />} />
              <Route path="akun" element={<Account />} />
              <Route path="panduan" element={<Guide />} />
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* Rute Autentikasi */}
            <Route path="masuk" element={<Login />} />
            <Route path="daftar" element={<Register />} />
            <Route path="konfirmasi-email" element={<ConfirmEmail />} />

            {/* Rute Dasbor Pemilik */}
            <Route
              path="dashboard-pemilik"
              element={
                <ProtectedOwnerRoute>
                  <OwnerDashboard />
                </ProtectedOwnerRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
);
