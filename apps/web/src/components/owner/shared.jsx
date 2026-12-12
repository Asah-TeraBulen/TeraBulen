import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Search, X } from "lucide-react";
import { Badge } from "../ui.jsx";

export const STATUS_LABELS = {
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

const STATUS_TONE = {
  awaiting_payment: "warn",
  awaiting_verification: "warn",
  completed: "ok",
  payment_rejected: "bad",
  expired: "bad",
  cancelled: "bad",
};

export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONE[status] ?? "active"}>{STATUS_LABELS[status] ?? status}</Badge>;
}

export const UNIT_LABELS = { PCS: "pcs", BKS: "bungkus", RCG: "renceng" };

export const FULFILLMENT_LABELS = {
  delivery: "Antar ke alamat",
  pickup: "Ambil di toko",
};

export function useDebounced(value, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

// Filter, pencarian, dan halaman daftar disimpan di URL, jadi muat ulang dan tombol kembali tidak mengosongkannya.
// Nilai yang sama dengan bawaan tidak ditulis; setiap perubahan filter kembali ke halaman 1.
export function useListParams(defaults) {
  const [params, setParams] = useSearchParams();
  const all = { hal: "1", ...defaults };
  const values = Object.fromEntries(Object.entries(all).map(([k, d]) => [k, params.get(k) ?? d]));
  function update(patch) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries({ hal: "1", ...patch })) {
          if (v == null || v === "" || String(v) === String(all[k])) next.delete(k);
          else next.set(k, String(v));
        }
        return next;
      },
      { replace: true },
    );
  }
  return [values, update];
}

// Kolom cari: ketikan langsung tampil, URL dan permintaan ke server menunggu jeda mengetik.
export function useSearchParam(value, update) {
  const [search, setSearch] = useState(value);
  const debounced = useDebounced(search.trim());
  useEffect(() => {
    if (debounced !== value) update({ q: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return [search, setSearch];
}

// Native <dialog> + showModal: Esc menutup, latar jadi inert, fokus kembali ke pemicu.
export function Dialog({ open, onClose, label, className = "", children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      if (d.showModal) d.showModal();
      else d.setAttribute("open", "");
    } else if (!open && d.open) {
      if (d.close) d.close();
      else d.removeAttribute("open");
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      // Hanya penutupan oleh pengguna (Esc); penutupan karena prop open=false tidak memanggil onClose lagi.
      onClose={() => open && onClose()}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`bg-white p-0 text-navy shadow-soft backdrop:bg-navy/50 ${className}`}
    >
      {open && children}
    </dialog>
  );
}

export function CloseButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Tutup"
      className="flex size-11 shrink-0 items-center justify-center rounded-full text-meta hover:bg-rose-tint hover:text-navy lg:size-9"
    >
      <X size={18} aria-hidden />
    </button>
  );
}

export function SearchInput({ label, value, onChange, className = "" }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-meta" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-full border border-line bg-white pr-4 pl-9 text-base text-navy placeholder:text-meta focus:outline-2 focus:outline-navy lg:h-9 lg:text-body-d"
      />
    </div>
  );
}

// Satu gaya filter untuk semua tab pemilik: segmen dengan penanda aktif navy.
export function Segmented({ label, options, value, onChange }) {
  return (
    // Di HP satu baris yang bisa digeser, supaya daftar tidak terdorong ke bawah.
    <div
      role="group"
      aria-label={label}
      className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`chip ${value === o.id ? "chip-active font-bold" : ""}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function LoadError({ text, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
      <p className="text-body text-navy lg:text-body-d">{text}</p>
      <button type="button" onClick={onRetry} className="btn-secondary">
        Coba lagi
      </button>
    </div>
  );
}

export function Pager({ page, total, pageSize, noun, onPage }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-meta lg:text-meta-d">
      <span>
        {total === 0
          ? `Menampilkan 0 ${noun}`
          : `Menampilkan ${start + 1}–${Math.min(start + pageSize, total)} dari ${total} ${noun}`}
      </span>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="btn-secondary">
            Sebelumnya
          </button>
          <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="btn-secondary">
            Berikutnya
          </button>
        </div>
      )}
    </div>
  );
}

// Label membungkus kontrolnya, jadi setiap field terhubung tanpa id manual.
export function FormRow({ label, hint, error, note, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-bold text-navy">{label}</span>
      {note && <span className="mb-1.5 block text-meta lg:text-meta-d">{note}</span>}
      {children}
      {(error || hint) && (
        <span className={`mt-1 block text-meta lg:text-meta-d ${error ? "text-bad" : ""}`}>{error || hint}</span>
      )}
    </label>
  );
}

// Di HP dialog tampil sebagai bottom sheet; di desktop di tengah layar.
export const SHEET =
  "mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none rounded-t-hero lg:m-auto lg:max-h-[calc(100dvh-2rem)] lg:w-[calc(100%-2rem)] lg:rounded-card";

export const FIELD =
  "h-11 w-full rounded-field border border-line bg-white px-3.5 text-base text-navy focus:outline-2 focus:outline-navy lg:h-9 lg:text-body-d";

// Pesan API (4xx) sudah berbahasa Indonesia dari server; selain itu pakai pesan umum dengan langkah berikutnya.
export function actionError(err) {
  if (err?.status >= 400 && err.status < 500 && err.message) return err.message;
  if (err?.status === 0) return err.message;
  return "Aksi gagal. Periksa koneksi, lalu coba lagi.";
}

// Nomor bisa tersimpan sebagai 08…, 62… atau +62…; wa.me butuh 62… tanpa simbol.
export function waLink(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits.startsWith("0") ? `62${digits.slice(1)}` : digits}`;
}
