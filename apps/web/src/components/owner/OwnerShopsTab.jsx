import { useCallback, useEffect, useState } from "react";
import { LayoutGrid, Search } from "lucide-react";
import { api } from "../../lib/api.js";
import { useToast } from "../ui.jsx";

const PAGE_SIZE = 10;

function formatDate(iso) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export default function OwnerShopsTab({ onChanged }) {
  const toast = useToast();
  const [statusTab, setStatusTab] = useState("pending");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, counts: { pending: 0, approved: 0, rejected: 0 } });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: statusTab, page: String(page), limit: String(PAGE_SIZE) });
      if (search.trim()) qs.set("q", search.trim());
      setData(await api(`/admin/wholesale-applications?${qs}`));
    } catch {}
    setLoading(false);
  }, [statusTab, page, search]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDecision(id, action) {
    setBusyId(id);
    try {
      await api(`/admin/wholesale-applications/${id}/${action}`, {
        method: "POST",
        body: action === "reject" ? {} : undefined,
      });
      toast?.(
        action === "approve"
          ? "Pengajuan akun warung disetujui."
          : "Pengajuan akun warung ditolak.",
      );
      load();
      onChanged?.();
    } catch (err) {
      toast?.(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = data.counts?.pending ?? 0;
  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const startIdx = (page - 1) * PAGE_SIZE;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy">Akun warung</h1>
        <p className="mt-0.5 text-xs text-meta sm:text-sm">
          {pendingCount} pengajuan menunggu
        </p>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "pending", label: pendingCount > 0 ? `Menunggu · ${pendingCount}` : "Menunggu" },
            { id: "approved", label: "Disetujui" },
            { id: "rejected", label: "Ditolak" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setStatusTab(t.id);
                setPage(1);
              }}
              className={`chip ${statusTab === t.id ? "chip-active" : ""}`}
            >
              <LayoutGrid size={14} />
              <span className="text-xs font-semibold">{t.label}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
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
            placeholder="Cari nama, warung, atau nomor HP"
            className="h-10 w-full rounded-full border border-line bg-white pr-4 pl-9 text-xs placeholder:text-meta focus:outline-2 focus:outline-navy"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-3xl bg-white p-4 shadow-soft sm:p-5">
        {loading && data.items.length === 0 ? (
          <p className="py-8 text-center text-xs text-meta sm:text-sm">Memuat pengajuan…</p>
        ) : data.items.length === 0 ? (
          <p className="py-8 text-center text-xs text-meta sm:text-sm">
            Tidak ada data pengajuan pada tab ini.
          </p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-meta">
                <th className="pb-3">Pembeli</th>
                <th className="pb-3">Warung</th>
                <th className="pb-3">Catatan</th>
                <th className="pb-3">Pesanan selesai</th>
                <th className="pb-3">Diajukan</th>
                <th className="pb-3 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((s) => (
                <tr key={s.id}>
                  <td className="py-3.5">
                    <p className="font-bold text-navy">{s.customer?.name}</p>
                    <p className="text-xs text-meta">{s.customer?.phone}</p>
                  </td>
                  <td className="py-3.5">
                    <p className="font-bold text-navy">{s.shop_name}</p>
                    <p className="text-xs text-meta">{s.shop_address || "-"}</p>
                  </td>
                  <td className="py-3.5 text-meta">{s.note || "-"}</td>
                  <td className="py-3.5 font-semibold text-navy">{s.customer?.order_count ?? 0}</td>
                  <td className="py-3.5 text-meta">{formatDate(s.submitted_at)}</td>
                  <td className="py-3.5 text-right">
                    {s.status === "pending" ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => handleDecision(s.id, "reject")}
                          className="btn-danger h-9 px-4 text-xs font-bold"
                        >
                          Tolak
                        </button>
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => handleDecision(s.id, "approve")}
                          className="btn-primary h-9 px-4 text-xs font-bold"
                        >
                          Setujui
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          s.status === "approved"
                            ? "bg-ok-tint text-ok"
                            : "bg-bad-tint text-bad"
                        }`}
                      >
                        {s.status === "approved" ? "Disetujui" : "Ditolak"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-meta">
        <span>
          {data.total === 0
            ? "Menampilkan 0 pengajuan"
            : `Menampilkan ${startIdx + 1}–${Math.min(startIdx + PAGE_SIZE, data.total)} dari ${data.total} pengajuan`}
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
