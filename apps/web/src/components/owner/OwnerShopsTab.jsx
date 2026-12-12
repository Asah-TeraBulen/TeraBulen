import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api.js";
import { Badge, useToast } from "../ui.jsx";
import {
  actionError,
  Dialog,
  LoadError,
  Pager,
  SearchInput,
  Segmented,
  SHEET,
  useListParams,
  useSearchParam,
} from "./shared.jsx";

const PAGE_SIZE = 10;

const EMPTY = {
  pending: "Tidak ada pengajuan baru. Pengajuan akun warung dari pembeli akan muncul di sini.",
  approved: "Belum ada akun warung yang disetujui.",
  rejected: "Belum ada pengajuan yang ditolak.",
};

function formatDate(iso) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export default function OwnerShopsTab({ onChanged }) {
  const toast = useToast();
  const [params, update] = useListParams({ status: "pending", q: "" });
  const [search, setSearch] = useSearchParam(params.q, update);
  const statusTab = params.status in EMPTY ? params.status : "pending";
  const query = params.q;
  const page = Math.max(1, Number(params.hal) || 1);
  const [data, setData] = useState({
    items: [],
    total: 0,
    counts: { pending: 0, approved: 0, rejected: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState(null);
  // Dialog konfirmasi: { kind: "reject" | "retail", app }.
  const [confirm, setConfirm] = useState(null);
  const [message, setMessage] = useState("");
  // Data pengajuan tidak memuat price_tier, jadi akun yang baru dijadikan eceran dicatat di sesi ini.
  const [demoted, setDemoted] = useState(() => new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const qs = new URLSearchParams({
        status: statusTab,
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (query) qs.set("q", query);
      setData(await api(`/admin/wholesale-applications?${qs}`));
    } catch {
      setFailed(true);
    }
    setLoading(false);
  }, [statusTab, page, query]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(id, request, successText) {
    setBusyId(id);
    try {
      await request();
      toast?.(successText);
      setConfirm(null);
      load();
      onChanged?.();
      return true;
    } catch (err) {
      toast?.(actionError(err), { error: true });
      return false;
    } finally {
      setBusyId(null);
    }
  }

  const approve = (app) =>
    run(
      app.id,
      () =>
        api(`/admin/wholesale-applications/${app.id}/approve`, {
          method: "POST",
        }),
      `Akun warung ${app.shop_name} disetujui. Bisa dikembalikan lewat Jadikan eceran.`,
    );

  async function handleConfirm(e) {
    e.preventDefault();
    const { kind, app } = confirm;
    if (kind === "reject") {
      run(
        app.id,
        () =>
          api(`/admin/wholesale-applications/${app.id}/reject`, {
            method: "POST",
            body: { message: message.trim() || null },
          }),
        `Pengajuan ${app.shop_name} ditolak.`,
      );
    } else {
      const ok = await run(
        app.id,
        () =>
          api(`/admin/customers/${app.customer.id}/price-tier`, {
            method: "POST",
            body: { price_tier: "retail" },
          }),
        `${app.customer?.name} sekarang memakai harga eceran.`,
      );
      if (ok) setDemoted((s) => new Set(s).add(app.id));
    }
  }

  function openConfirm(kind, app) {
    setMessage("");
    setConfirm({ kind, app });
  }

  const pendingCount = data.counts?.pending ?? 0;

  function actions(s) {
    if (s.status === "pending") {
      return (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busyId === s.id}
            onClick={() => openConfirm("reject", s)}
            className="btn-danger font-bold"
          >
            Tolak
          </button>
          <button type="button" disabled={busyId === s.id} onClick={() => approve(s)} className="btn-primary">
            Setujui
          </button>
        </div>
      );
    }
    if (s.status === "approved") {
      return demoted.has(s.id) ? (
        <Badge tone="active">Harga eceran</Badge>
      ) : (
        <div className="flex items-center gap-2">
          <Badge tone="ok">Disetujui</Badge>
          <button type="button" disabled={busyId === s.id} onClick={() => openConfirm("retail", s)} className="btn-secondary">
            Jadikan eceran
          </button>
        </div>
      );
    }
    return <Badge tone="bad">Ditolak</Badge>;
  }

  return (
    <div>
      <div className="mb-6">
        <h1 tabIndex={-1} className="text-heading font-bold text-navy focus:outline-none lg:text-2xl">
          Akun warung
        </h1>
        <p className="mt-0.5 text-meta lg:text-meta-d">{pendingCount} pengajuan menunggu</p>
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          label="Filter status pengajuan"
          options={[
            {
              id: "pending",
              label: pendingCount > 0 ? `Menunggu · ${pendingCount}` : "Menunggu",
            },
            { id: "approved", label: "Disetujui" },
            { id: "rejected", label: "Ditolak" },
          ]}
          value={statusTab}
          onChange={(id) => update({ status: id })}
        />
        <SearchInput label="Cari nama, warung, atau nomor HP" value={search} onChange={setSearch} className="w-full sm:w-72" />
      </div>

      <div
        aria-busy={loading}
        className={`card p-4 transition-opacity lg:p-5 ${loading && data.items.length ? "opacity-60" : ""}`}
      >
        {failed ? (
          <LoadError text="Daftar pengajuan gagal dimuat. Periksa koneksi, lalu coba lagi." onRetry={load} />
        ) : loading && data.items.length === 0 ? (
          <p className="py-8 text-center text-meta">Memuat pengajuan…</p>
        ) : data.items.length === 0 ? (
          <p className="py-8 text-center text-meta">
            {query ? `Tidak ada pengajuan yang cocok dengan “${query}”.` : EMPTY[statusTab]}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-line lg:hidden">
              {data.items.map((s) => (
                <li key={s.id} className="space-y-2 py-4">
                  <div>
                    <p className="font-bold text-navy">{s.shop_name}</p>
                    <p className="text-meta">{s.shop_address || "Alamat warung belum diisi"}</p>
                  </div>
                  <p className="text-navy">
                    {s.customer?.name} · <span className="text-meta">{s.customer?.phone}</span>
                  </p>
                  <p className="text-meta">
                    {s.customer?.order_count ?? 0} pesanan selesai · diajukan {formatDate(s.submitted_at)}
                  </p>
                  {s.note && <p className="rounded-field bg-cream p-3 text-navy">{s.note}</p>}
                  {actions(s)}
                </li>
              ))}
            </ul>

            <table className="hidden w-full text-left lg:table">
              <thead>
                <tr className="border-b border-line text-meta-d text-meta">
                  <th className="pb-3 font-medium">Pembeli</th>
                  <th className="pb-3 font-medium">Warung</th>
                  <th className="pb-3 font-medium">Catatan</th>
                  <th className="pb-3 font-medium">Pesanan selesai</th>
                  <th className="pb-3 font-medium">Diajukan</th>
                  <th className="pb-3 text-right font-medium">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3.5">
                      <p className="font-bold text-navy">{s.customer?.name}</p>
                      <p className="text-meta-d text-meta">{s.customer?.phone}</p>
                    </td>
                    <td className="py-3.5">
                      <p className="font-bold text-navy">{s.shop_name}</p>
                      <p className="text-meta-d text-meta">{s.shop_address || "-"}</p>
                    </td>
                    <td className="py-3.5 text-meta">{s.note || "-"}</td>
                    <td className="py-3.5 font-bold text-navy tabular-nums">{s.customer?.order_count ?? 0}</td>
                    <td className="py-3.5 text-meta">{formatDate(s.submitted_at)}</td>
                    <td className="py-3.5">
                      <div className="flex justify-end">{actions(s)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      <Pager page={page} total={data.total} pageSize={PAGE_SIZE} noun="pengajuan" onPage={(n) => update({ hal: n })} />

      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        label={confirm?.kind === "reject" ? "Tolak pengajuan akun warung" : "Jadikan akun eceran"}
        className={`${SHEET} lg:max-w-[460px]`}
      >
        {confirm && (
          <form onSubmit={handleConfirm} className="p-6">
            {confirm.kind === "reject" ? (
              <>
                <h2 className="text-heading font-bold text-navy">Tolak pengajuan {confirm.app.shop_name}?</h2>
                <p className="mt-1 text-meta lg:text-meta-d">Pembeli tetap memakai harga eceran dan bisa mengajukan lagi.</p>
                <label className="mt-4 block">
                  <span className="mb-1.5 block font-bold text-navy">
                    Pesan untuk pembeli <span className="font-medium text-meta">(opsional)</span>
                  </span>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Contoh: lengkapi alamat warung, lalu ajukan lagi"
                    className="w-full rounded-field border border-line p-3 text-base placeholder:text-meta focus:outline-2 focus:outline-navy lg:text-body-d"
                  />
                </label>
              </>
            ) : (
              <>
                <h2 className="text-heading font-bold text-navy">Jadikan {confirm.app.customer?.name} akun eceran?</h2>
                <p className="mt-1 text-meta lg:text-meta-d">
                  Pesanan berikutnya memakai harga eceran. Pesanan yang sudah dibuat tidak berubah.
                </p>
              </>
            )}
            <div className="mt-6 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setConfirm(null)} className="btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={busyId === confirm.app.id} className="btn-danger font-bold">
                {confirm.kind === "reject" ? "Tolak pengajuan" : "Jadikan eceran"}
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
