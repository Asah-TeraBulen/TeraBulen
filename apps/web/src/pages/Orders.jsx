import { useState } from "react";
import { Link, Navigate } from "react-router";
import { ChevronRight } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { useApi } from "../lib/useApi.js";
import { formatRupiah } from "../lib/format.js";
import EmptyState from "../components/EmptyState.jsx";

const STATUS_BADGE = {
  awaiting_payment: { cls: "bg-amber-100 text-amber-800", label: "Menunggu pembayaran" },
  awaiting_verification: { cls: "bg-amber-100 text-amber-800", label: "Menunggu verifikasi" },
  payment_rejected: { cls: "bg-rose-100 text-rose-700", label: "Bukti bayar ditolak" },
  processing: { cls: "bg-[#FBE4E8] text-navy", label: "Disiapkan" },
  out_for_delivery: { cls: "bg-sky-100 text-sky-800", label: "Diantar" },
  ready_for_pickup: { cls: "bg-sky-100 text-sky-800", label: "Siap diambil" },
  completed: { cls: "bg-ok-tint text-ok", label: "Selesai" },
  expired: { cls: "bg-slate-100 text-meta", label: "Kedaluwarsa" },
  cancelled: { cls: "bg-slate-100 text-meta", label: "Dibatalkan" },
};

const REJECT_TEXT = {
  amount_mismatch: "Nominal transfer tidak sesuai",
  unreadable: "Foto bukti tidak terbaca",
  not_received: "Pembayaran belum masuk",
  insufficient_stock: "Stok barang tidak mencukupi",
  other: "Ditolak oleh toko",
};

function formatDate(iso) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export default function Orders() {
  const { user } = useAuth();
  const [tab, setTab] = useState("active"); // 'active' | 'done'
  const { data, loading, error, reload } = useApi(`/orders?group=${tab}&limit=50`);

  if (!user) return <Navigate to="/masuk" replace />;

  const items = data?.items ?? [];

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#FBE4E8]/40 via-white to-white py-6 lg:py-10">
      <div className="mx-auto max-w-3xl px-4">
        <h1 className="mb-5 text-2xl font-bold text-navy">Pesanan saya</h1>

        <div className="mb-6 grid grid-cols-2 rounded-full border border-line bg-white p-1">
          <button
            type="button"
            onClick={() => setTab("active")}
            className={`h-10 rounded-full text-xs font-bold transition sm:text-sm ${
              tab === "active"
                ? "bg-navy text-white"
                : "text-meta hover:text-navy"
            }`}
          >
            Berjalan
          </button>
          <button
            type="button"
            onClick={() => setTab("done")}
            className={`h-10 rounded-full text-xs font-bold transition sm:text-sm ${
              tab === "done"
                ? "bg-navy text-white"
                : "text-meta hover:text-navy"
            }`}
          >
            Selesai
          </button>
        </div>

        {error ? (
          <EmptyState error title="Daftar pesanan belum bisa dimuat." hint={error.message}>
            <button type="button" onClick={reload} className="btn-secondary">
              Coba lagi
            </button>
          </EmptyState>
        ) : loading && !data ? (
          <div className="space-y-3.5">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-3xl bg-white p-5 shadow-xs" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title={
              tab === "active"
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
            {items.map((order) => {
              const badge = STATUS_BADGE[order.status] ?? { cls: "bg-slate-100 text-navy", label: order.status };
              const needsPayment = order.status === "awaiting_payment" || order.status === "payment_rejected";
              return (
                <div
                  key={order.id}
                  className="rounded-3xl bg-white p-5 shadow-xs transition hover:shadow-sm"
                >
                  <Link to={`/pesanan/${order.id}`} className="block">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-navy">
                        Pesanan {order.code}
                      </p>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-meta">
                      {formatDate(order.created_at)} · {order.item_count} barang
                    </p>

                    <div className="mt-2.5 flex items-center justify-between">
                      <p className="text-base font-extrabold text-navy">
                        {formatRupiah(order.total)}
                      </p>
                      <ChevronRight size={18} className="text-meta" />
                    </div>
                  </Link>

                  {needsPayment && (
                    <div className="mt-3 border-t border-line pt-3">
                      {order.rejection && (
                        <p className="mb-2.5 text-xs text-bad">
                          Alasan: {order.rejection.message || REJECT_TEXT[order.rejection.reason] || order.rejection.reason}
                        </p>
                      )}
                      <Link
                        to={`/pembayaran/${order.id}`}
                        className="flex h-10 w-full items-center justify-center rounded-full border border-line bg-white text-xs font-bold text-navy hover:bg-slate-50"
                      >
                        {order.status === "payment_rejected" ? "Unggah ulang bukti bayar" : "Bayar sekarang"}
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
