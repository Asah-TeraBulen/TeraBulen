import { useState } from "react";
import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { getOrders } from "../lib/mockData.js";
import EmptyState from "../components/EmptyState.jsx";

export default function Orders() {
  const [tab, setTab] = useState("berjalan"); // 'berjalan' | 'selesai'
  const allOrders = getOrders();

  const filtered = allOrders.filter((o) =>
    tab === "selesai" ? o.status === "selesai" : o.status !== "selesai",
  );

  function renderStatusBadge(status) {
    if (status === "menunggu_verifikasi") {
      return (
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
          Menunggu verifikasi
        </span>
      );
    }
    if (status === "ditolak") {
      return (
        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
          Bukti bayar ditolak
        </span>
      );
    }
    if (status === "diantar") {
      return (
        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
          Diantar
        </span>
      );
    }
    if (status === "selesai") {
      return (
        <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
          Selesai
        </span>
      );
    }
    return (
      <span className="rounded-full bg-[#FBE4E8] px-2.5 py-0.5 text-[11px] font-semibold text-navy">
        Disiapkan
      </span>
    );
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#FBE4E8]/40 via-white to-white py-6 lg:py-10">
      <div className="mx-auto max-w-3xl px-4">
        <h1 className="mb-5 text-2xl font-bold text-navy">Pesanan saya</h1>

        {/* Tab Pill Berjalan vs Selesai */}
        <div className="mb-6 grid grid-cols-2 rounded-full border border-line bg-white p-1">
          <button
            type="button"
            onClick={() => setTab("berjalan")}
            className={`h-10 rounded-full text-xs font-bold transition sm:text-sm ${
              tab === "berjalan"
                ? "bg-navy text-white"
                : "text-meta hover:text-navy"
            }`}
          >
            Berjalan
          </button>
          <button
            type="button"
            onClick={() => setTab("selesai")}
            className={`h-10 rounded-full text-xs font-bold transition sm:text-sm ${
              tab === "selesai"
                ? "bg-navy text-white"
                : "text-meta hover:text-navy"
            }`}
          >
            Selesai
          </button>
        </div>

        {/* Daftar Kartu Pesanan */}
        {filtered.length === 0 ? (
          <EmptyState
            title={
              tab === "berjalan"
                ? "Tidak ada pesanan berjalan."
                : "Belum ada pesanan selesai."
            }
            hint="Yuk mulai belanja kebutuhan harianmu di katalog."
          >
            <Link to="/katalog" className="btn-primary rounded-full px-6">
              Belanja sekarang
            </Link>
          </EmptyState>
        ) : (
          <div className="space-y-3.5">
            {filtered.map((order) => {
              const totalItems = order.items.reduce((s, i) => s + i.qty, 0);
              return (
                <div
                  key={order.id}
                  className="rounded-3xl bg-white p-5 shadow-xs transition hover:shadow-sm"
                >
                  <Link to={`/pesanan/${order.id}`} className="block">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-navy">
                        Pesanan #{order.id}
                      </p>
                      {renderStatusBadge(order.status)}
                    </div>

                    <p className="mt-1 text-xs text-meta">
                      {order.date} · {totalItems} barang
                    </p>

                    <div className="mt-2.5 flex items-center justify-between">
                      <p className="text-base font-extrabold text-navy">
                        Rp {order.total.toLocaleString("id-ID")}
                      </p>
                      <ChevronRight size={18} className="text-meta" />
                    </div>
                  </Link>

                  {/* Jika bukti bayar ditolak, muncul alasan & tombol Unggah ulang */}
                  {order.status === "ditolak" && (
                    <div className="mt-3 border-t border-line pt-3">
                      <p className="mb-2.5 text-xs text-meta">
                        Alasan:{" "}
                        {order.rejectReason || "Bukti transfer kurang jelas."}
                      </p>
                      <Link
                        to={`/pembayaran/${order.id}`}
                        className="flex h-10 w-full items-center justify-center rounded-full border border-line bg-white text-xs font-bold text-navy hover:bg-slate-50"
                      >
                        Unggah ulang bukti bayar
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
