import { useState } from "react";
import { LayoutGrid, Search } from "lucide-react";

const PAGE_SIZE = 5;

export default function OwnerShopsTab({ shops, onDecision }) {
  const [statusTab, setStatusTab] = useState("menunggu");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const pendingCount = shops.filter((s) => s.status === "menunggu").length;
  const filtered = shops.filter((s) => {
    const matchTab = s.status === statusTab;
    const matchSearch =
      !search ||
      s.ownerName.toLowerCase().includes(search.toLowerCase()) ||
      s.shopName.toLowerCase().includes(search.toLowerCase()) ||
      s.phone.includes(search);
    return matchTab && matchSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginated = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy">Akun warung</h1>
        <p className="mt-0.5 text-xs text-meta sm:text-sm">
          {pendingCount} pengajuan menunggu
        </p>
      </div>

      {/* Filter Tab + Pencarian */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              id: "menunggu",
              label:
                pendingCount > 0 ? `Menunggu · ${pendingCount}` : "Menunggu",
            },
            { id: "disetujui", label: "Disetujui" },
            { id: "ditolak", label: "Ditolak" },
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

      {/* Tabel Pengajuan Warung */}
      <div className="overflow-x-auto rounded-3xl bg-white p-4 shadow-soft sm:p-5">
        {paginated.length === 0 ? (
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
              {paginated.map((s) => (
                <tr key={s.id}>
                  <td className="py-3.5">
                    <p className="font-bold text-navy">{s.ownerName}</p>
                    <p className="text-xs text-meta">{s.phone}</p>
                  </td>
                  <td className="py-3.5">
                    <p className="font-bold text-navy">{s.shopName}</p>
                    <p className="text-xs text-meta">{s.shopAddress}</p>
                  </td>
                  <td className="py-3.5 text-meta">{s.note}</td>
                  <td className="py-3.5 font-semibold text-navy">
                    {s.completedOrders}
                  </td>
                  <td className="py-3.5 text-meta">{s.submittedAt}</td>
                  <td className="py-3.5 text-right">
                    {s.status === "menunggu" ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onDecision(s.id, "ditolak")}
                          className="btn-danger h-9 px-4 text-xs font-bold"
                        >
                          Tolak
                        </button>
                        <button
                          type="button"
                          onClick={() => onDecision(s.id, "disetujui")}
                          className="btn-primary h-9 px-4 text-xs font-bold"
                        >
                          Setujui
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          s.status === "disetujui"
                            ? "bg-ok-tint text-ok"
                            : "bg-bad-tint text-bad"
                        }`}
                      >
                        {s.status === "disetujui" ? "Disetujui" : "Ditolak"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer Pagination */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-meta">
        <span>
          {filtered.length === 0
            ? "Menampilkan 0 pengajuan"
            : `Menampilkan ${startIdx + 1}–${Math.min(startIdx + PAGE_SIZE, filtered.length)} dari ${filtered.length} pengajuan`}
        </span>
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
      </div>
    </div>
  );
}
