import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { api } from "../../lib/api.js";
import { formatRupiah } from "../../lib/format.js";
import OwnerOrderDetail from "./OwnerOrderDetail.jsx";

const PAGE_SIZE = 10;

const STATUS_LABELS = {
  awaiting_payment: "Menunggu bayar",
  awaiting_verification: "Perlu diverifikasi",
  payment_rejected: "Ditolak",
  processing: "Disiapkan",
  out_for_delivery: "Diantar",
  ready_for_pickup: "Siap diambil",
  completed: "Selesai",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
};

function formatTime(iso) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default function OwnerOrdersTab({
  initialSelectedOrderId = null,
  onClearInitialOrder,
  onChanged,
}) {
  const [filterTab, setFilterTab] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState(initialSelectedOrderId);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, counts: {} });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedOrderId(initialSelectedOrderId);
  }, [initialSelectedOrderId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: filterTab, page: String(page), limit: String(PAGE_SIZE) });
      if (search.trim()) qs.set("q", search.trim());
      setData(await api(`/admin/orders?${qs}`));
    } catch {}
    setLoading(false);
  }, [filterTab, page, search]);

  useEffect(() => {
    load();
  }, [load]);

  if (selectedOrderId) {
    return (
      <OwnerOrderDetail
        orderId={selectedOrderId}
        onBack={() => {
          setSelectedOrderId(null);
          onClearInitialOrder?.();
        }}
        onUpdated={() => {
          load();
          onChanged?.();
        }}
      />
    );
  }

  const counts = data.counts ?? {};
  const tabs = [
    { id: "all", label: "Semua" },
    {
      id: "awaiting_verification",
      label: counts.awaiting_verification > 0 ? `Perlu diverifikasi · ${counts.awaiting_verification}` : "Perlu diverifikasi",
    },
    { id: "processing", label: "Diproses" },
    { id: "completed", label: "Selesai" },
    { id: "rejected", label: "Ditolak" },
    { id: "cancelled", label: "Dibatalkan" },
  ];

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const startIdx = (page - 1) * PAGE_SIZE;

  function renderStatusDot(status) {
    const dotColor =
      status === "awaiting_verification"
        ? "bg-warn"
        : status === "completed"
          ? "bg-ok"
          : status === "payment_rejected" || status === "expired" || status === "cancelled"
            ? "bg-bad"
            : "bg-navy";

    return (
      <span className="inline-flex items-center gap-2 font-medium text-navy">
        <span className={`size-2 rounded-full ${dotColor}`} />
        {STATUS_LABELS[status] ?? status}
      </span>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy">Pesanan</h1>
        <p className="mt-0.5 text-xs text-meta sm:text-sm">
          Semua pesanan yang masuk dari website.
        </p>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-line bg-white p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setFilterTab(t.id);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filterTab === t.id
                  ? "bg-rose-tint font-bold text-navy"
                  : "text-meta hover:text-navy"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-meta"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari no. pesanan atau nama"
            className="h-10 w-full rounded-full border border-line bg-white pr-4 pl-9 text-xs placeholder:text-meta focus:outline-2 focus:outline-navy"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-3xl bg-white p-4 shadow-soft sm:p-5">
        {loading && data.items.length === 0 ? (
          <p className="py-8 text-center text-xs text-meta sm:text-sm">Memuat pesanan…</p>
        ) : data.items.length === 0 ? (
          <p className="py-8 text-center text-xs text-meta sm:text-sm">
            Tidak ada pesanan yang cocok.
          </p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-meta">
                <th className="pb-3">No. pesanan</th>
                <th className="pb-3">Pembeli</th>
                <th className="pb-3">Barang</th>
                <th className="pb-3">Total</th>
                <th className="pb-3">Cara terima</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right">Masuk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((order) => (
                <tr
                  key={order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                  className="cursor-pointer transition hover:bg-rose-tint/30"
                >
                  <td className="py-3.5 font-bold text-navy">{order.code}</td>
                  <td className="py-3.5 font-medium text-navy">{order.customer_name}</td>
                  <td className="py-3.5 text-meta">{order.item_count} barang</td>
                  <td className="py-3.5 font-bold text-navy">{formatRupiah(order.total)}</td>
                  <td className="py-3.5 text-navy">
                    {order.fulfillment === "delivery" ? "Antar" : "Ambil di toko"}
                  </td>
                  <td className="py-3.5">{renderStatusDot(order.status)}</td>
                  <td className="py-3.5 text-right text-meta">{formatTime(order.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-meta">
        <span>
          {data.total === 0
            ? "Menampilkan 0 pesanan"
            : `Menampilkan ${startIdx + 1}–${Math.min(startIdx + PAGE_SIZE, data.total)} dari ${data.total} pesanan`}
        </span>

        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary h-9 px-4 text-xs font-bold text-navy"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary h-9 px-4 text-xs font-bold text-navy"
            >
              Berikutnya
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
