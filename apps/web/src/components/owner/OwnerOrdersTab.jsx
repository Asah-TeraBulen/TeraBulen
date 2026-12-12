import { useCallback, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { api } from "../../lib/api.js";
import { formatRupiah } from "../../lib/format.js";
import OwnerOrderDetail from "./OwnerOrderDetail.jsx";
import {
  FULFILLMENT_LABELS,
  LoadError,
  Pager,
  SearchInput,
  Segmented,
  StatusBadge,
  useListParams,
  useSearchParam,
} from "./shared.jsx";

const PAGE_SIZE = 10;

function formatTime(iso) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

// Pesanan yang dibuka disimpan di URL oleh induknya (?order=), jadi tombol kembali HP dan muat ulang tetap di tempat.
export default function OwnerOrdersTab({ orderId = null, backLabel = "Pesanan", onOpenOrder, onCloseOrder, onChanged }) {
  const [params, update] = useListParams({ status: "all", q: "" });
  const [search, setSearch] = useSearchParam(params.q, update);
  const filterTab = params.status;
  const query = params.q;
  const page = Math.max(1, Number(params.hal) || 1);
  const [data, setData] = useState({ items: [], total: 0, counts: {} });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const qs = new URLSearchParams({
        status: filterTab,
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (query) qs.set("q", query);
      setData(await api(`/admin/orders?${qs}`));
    } catch {
      setFailed(true);
    }
    setLoading(false);
  }, [filterTab, page, query]);

  useEffect(() => {
    load();
  }, [load]);

  if (orderId) {
    return (
      <OwnerOrderDetail
        key={orderId}
        orderId={orderId}
        backLabel={backLabel}
        onBack={onCloseOrder}
        onOpenOrder={onOpenOrder}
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
    { id: "processing", label: "Berjalan" },
    { id: "completed", label: "Selesai" },
    { id: "rejected", label: "Ditolak" },
    { id: "cancelled", label: "Dibatalkan" },
  ];

  let empty = "Belum ada pesanan dari website.";
  if (query) empty = `Tidak ada pesanan dengan nomor atau nama “${query}”.`;
  else if (filterTab === "awaiting_verification") empty = "Semua bukti bayar sudah diperiksa.";
  else if (filterTab !== "all") empty = "Tidak ada pesanan dengan status ini.";

  return (
    <div>
      <div className="mb-6">
        <h1 tabIndex={-1} className="text-heading font-bold text-navy focus:outline-none lg:text-2xl">
          Pesanan
        </h1>
        <p className="mt-0.5 text-meta lg:text-meta-d">Semua pesanan yang masuk dari website.</p>
      </div>

      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Segmented label="Filter status pesanan" options={tabs} value={filterTab} onChange={(id) => update({ status: id })} />
        <SearchInput label="Cari no. pesanan atau nama" value={search} onChange={setSearch} className="w-full sm:w-72" />
      </div>

      <div
        aria-busy={loading}
        className={`card p-4 transition-opacity lg:p-5 ${loading && data.items.length ? "opacity-60" : ""}`}
      >
        {failed ? (
          <LoadError text="Daftar pesanan gagal dimuat. Periksa koneksi, lalu coba lagi." onRetry={load} />
        ) : loading && data.items.length === 0 ? (
          <p className="py-8 text-center text-meta">Memuat pesanan…</p>
        ) : data.items.length === 0 ? (
          <p className="py-8 text-center text-meta">{empty}</p>
        ) : (
          <>
            <ul className="divide-y divide-line lg:hidden">
              {data.items.map((order) => (
                <li key={order.id}>
                  <button
                    type="button"
                    onClick={() => onOpenOrder(order.id)}
                    className="flex w-full items-center gap-3 py-3.5 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-navy">{order.code}</span>
                        <StatusBadge status={order.status} />
                      </div>
                      <p className="truncate text-navy">{order.customer_name}</p>
                      <p className="text-meta">
                        {order.item_count} barang · {FULFILLMENT_LABELS[order.fulfillment]} · {formatTime(order.created_at)}
                      </p>
                    </div>
                    <span className="font-bold text-navy tabular-nums">{formatRupiah(order.total)}</span>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-meta" />
                  </button>
                </li>
              ))}
            </ul>

            <table className="hidden w-full text-left lg:table">
              <thead>
                <tr className="border-b border-line text-meta-d text-meta">
                  <th className="pb-3 font-medium">No. pesanan</th>
                  <th className="pb-3 font-medium">Pembeli</th>
                  <th className="pb-3 font-medium">Barang</th>
                  <th className="pb-3 font-medium">Total</th>
                  <th className="pb-3 font-medium">Cara terima</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 text-right font-medium">Masuk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => onOpenOrder(order.id)}
                    className="cursor-pointer transition hover:bg-rose-tint/40"
                  >
                    <td className="py-3.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenOrder(order.id);
                        }}
                        className="min-h-6 font-bold text-navy underline-offset-4 hover:underline"
                      >
                        {order.code}
                      </button>
                    </td>
                    <td className="py-3.5 text-navy">{order.customer_name}</td>
                    <td className="py-3.5 text-meta">{order.item_count} barang</td>
                    <td className="py-3.5 font-bold text-navy tabular-nums">{formatRupiah(order.total)}</td>
                    <td className="py-3.5 text-navy">{FULFILLMENT_LABELS[order.fulfillment]}</td>
                    <td className="py-3.5">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="py-3.5 text-right text-meta">{formatTime(order.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      <Pager page={page} total={data.total} pageSize={PAGE_SIZE} noun="pesanan" onPage={(n) => update({ hal: n })} />
    </div>
  );
}
