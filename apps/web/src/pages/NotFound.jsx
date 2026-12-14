import { Link } from "react-router";
import EmptyState from "../components/EmptyState.jsx";

export default function NotFound() {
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
