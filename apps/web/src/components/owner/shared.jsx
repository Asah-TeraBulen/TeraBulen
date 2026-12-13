import { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import { Badge } from "../ui.jsx";
import { STATUS_LABELS } from "./helpers.js";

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

// Native <dialog> + showModal: Esc menutup, latar jadi inert, fokus kembali ke pemicu.
// Hanya gerak masuk: isi di-unmount saat ditutup, gerak keluar akan memudarkan kotak kosong.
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
      className={`bg-white p-0 text-navy shadow-soft transition-[opacity,translate] duration-200 ease-out starting:open:translate-y-4 starting:open:opacity-0 backdrop:bg-navy/50 backdrop:transition-opacity backdrop:duration-200 starting:open:backdrop:opacity-0 ${className}`}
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
