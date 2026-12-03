import { Navigate } from "react-router";

export default function ProtectedOwnerRoute({ children }) {
  const savedUser = localStorage.getItem("terabulen_user");
  const user = savedUser ? JSON.parse(savedUser) : null;

  // Jika belum login, arahkan ke halaman masuk
  if (!user) {
    return <Navigate to="/masuk" replace />;
  }

  // Jika login tapi bukan pemilik (role === 'buyer'), kembalikan ke beranda pembeli
  if (user.role !== "owner") {
    return <Navigate to="/" replace />;
  }

  // Jika benar pemilik, izinkan buka dashboard
  return children;
}
