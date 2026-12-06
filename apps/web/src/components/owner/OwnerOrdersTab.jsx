import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import OwnerOrderDetail from "./OwnerOrderDetail.jsx";

const PAGE_SIZE = 6;

export default function OwnerOrdersTab({
  orders,
  onUpdateStatus,
  initialSelectedOrderId = null,
  onClearInitialOrder,
}) {
  const [filterTab, setFilterTab] = useState("semua");
  const [search, setSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState(
    initialSelectedOrderId,
  );
  const [page, setPage] = useState(1);

  useEffect(() => {
    setSelectedOrderId(initialSelectedOrderId);
  }, [initialSelectedOrderId]);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || null;

  if (selectedOrder) {
    return (
      <OwnerOrderDetail
        order={selectedOrder}
        onBack={() => {
          setSelectedOrderId(null);
          onClearInitialOrder?.();
        }}
        onUpdateStatus={onUpdateStatus}
      />
    );
  }

  const verifyCount = orders.filter(
    (o) => o.status === "perlu_verifikasi",
  ).length;

  const tabs = [
    { id: "semua", label: "Semua" },
    {
      id: "perlu_verifikasi",
      label:
        verifyCount > 0
          ? `Perlu diverifikasi · ${verifyCount}`
          : "Perlu diverifikasi",
    },
    { id: "diproses", label: "Diproses" },
    { id: "selesai", label: "Selesai" },
    { id: "ditolak", label: "Ditolak" },
  ];

  const filtered = orders.filter((o) => {
    const matchSearch =
      !search ||
      o.id.includes(search) ||
      o.buyer.toLowerCase().includes(search.toLowerCase());

    if (!matchSearch) return false;
    if (filterTab === "semua") return true;
    if (filterTab === "diproses")
      return o.status === "disiapkan" || o.status === "diantar";
    return o.status === filterTab;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginated = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  function renderStatusDot(status, label) {
    const dotColor =
      status === "perlu_verifikasi"
        ? "bg-warn"
        : status === "selesai"
          ? "bg-ok"
          : status === "ditolak"
            ? "bg-bad"
            : "bg-navy";

    return (
      <span className="inline-flex items-center gap-2 font-medium text-navy">
        <span className={`size-2 rounded-full ${dotColor}`} />
        {label}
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

      {/* Filter Bar & Pencarian */}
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

      {/* Tabel Pesanan */}
      <div className="overflow-x-auto rounded-3xl bg-white p-4 shadow-soft sm:p-5">
        {paginated.length === 0 ? (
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
              {paginated.map((order) => (
                <tr
                  key={order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                  className="cursor-pointer transition hover:bg-rose-tint/30"
                >
                  <td className="py-3.5 font-bold text-navy">#{order.id}</td>
                  <td className="py-3.5 font-medium text-navy">
                    {order.buyer}
                  </td>
                  <td className="py-3.5 text-meta">{order.itemCount} barang</td>
                  <td className="py-3.5 font-bold text-navy">
                    Rp {order.total.toLocaleString("id-ID")}
                  </td>
                  <td className="py-3.5 text-navy">{order.method}</td>
                  <td className="py-3.5">
                    {renderStatusDot(order.status, order.statusLabel)}
                  </td>
                  <td className="py-3.5 text-right text-meta">{order.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer Info & Pagination (Muncul otomatis jika lebih dari 1 halaman) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-meta">
        <span>
          {filtered.length === 0
            ? "Menampilkan 0 pesanan"
            : `Menampilkan ${startIdx + 1}–${Math.min(startIdx + PAGE_SIZE, filtered.length)} dari ${filtered.length} pesanan`}
        </span>

        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary h-9 px-4 text-xs font-bold text-navy"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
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
