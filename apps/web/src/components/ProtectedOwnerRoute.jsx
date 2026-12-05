import { Navigate } from "react-router";
import { useAuth } from "../lib/auth.jsx";

// Hanya tampilan; data pemilik tetap dijaga API (requireOwner).
export default function ProtectedOwnerRoute({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/masuk" replace />;
  if (user.role !== "owner") return <Navigate to="/" replace />;
  return children;
}
