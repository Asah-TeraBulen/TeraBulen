import { useEffect, useId, useRef, useState } from "react";
import { Minus, Package, Plus } from "lucide-react";
import { formatRupiah } from "../lib/format.js";
import { Button } from "./ui.jsx";

// Konfirmasi sebelum barang masuk keranjang. Bottom sheet di HP, dialog tengah di desktop.
// Esc dan klik latar menutup lewat close(), jadi onClose selalu terpanggil dari event "close".
// qty = jumlah awal tiap kali dibuka; jumlah yang dipilih dikirim lewat onConfirm(n).
export default function ConfirmAddDialog({ product, qty, stock = Infinity, open, onConfirm, onClose }) {
  const ref = useRef();
  const titleId = useId();
  const [n, setN] = useState(qty);

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) {
      setN(qty);
      dialog.showModal();
    } else if (!open && dialog.open) dialog.close();
  }, [open, qty]);

  function confirm() {
    // Dialog sudah tertutup = klik kedua dari klik ganda; jangan tambah lagi.
    if (!ref.current.open) return;
    ref.current.close();
    onConfirm(n);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
      className="m-0 mt-auto w-full max-w-none translate-y-full rounded-t-2xl bg-white p-0 text-navy shadow-soft transition-[translate,scale,opacity,display,overlay] supports-[overlay:auto]:transition-discrete duration-300 ease-drawer open:translate-y-0 starting:open:translate-y-full backdrop:bg-navy/40 backdrop:opacity-0 backdrop:transition-[opacity,display,overlay] supports-[overlay:auto]:backdrop:transition-discrete backdrop:duration-200 open:backdrop:opacity-100 starting:open:backdrop:opacity-0 lg:m-auto lg:max-w-[400px] lg:translate-y-0 lg:scale-[.96] lg:rounded-card lg:opacity-0 lg:duration-200 lg:ease-out lg:open:scale-100 lg:open:opacity-100 lg:starting:open:translate-y-0 lg:starting:open:scale-[.96] lg:starting:open:opacity-0"
    >
      <div className="px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))]">
        <h2 id={titleId} className="mb-4 text-title font-bold">
          Tambah ke keranjang?
        </h2>
        <div className="flex items-center gap-3">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-field bg-white">
            {product.image_url ? (
              <img src={product.image_url} alt="" className="size-full object-contain p-1 mix-blend-multiply" />
            ) : (
              <Package size={22} strokeWidth={1.5} className="text-muted" aria-hidden />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 font-medium">{product.name}</p>
            <p className="text-meta text-meta">
              {n} × {product.unit}
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex h-11 items-center rounded-full border border-line bg-white px-2">
            <button
              type="button"
              disabled={n <= 1}
              onClick={() => setN(n - 1)}
              aria-label="Kurangi jumlah"
              className="flex size-8 items-center justify-center rounded-full text-navy hover:bg-rose-tint disabled:opacity-40"
            >
              <Minus size={15} aria-hidden />
            </button>
            <span aria-live="polite" className="w-10 text-center text-sm font-bold tabular-nums">
              {n}
            </span>
            <button
              type="button"
              disabled={n >= stock}
              onClick={() => setN(n + 1)}
              aria-label="Tambah jumlah"
              className="flex size-8 items-center justify-center rounded-full text-navy hover:bg-rose-tint disabled:opacity-40"
            >
              <Plus size={15} aria-hidden />
            </button>
          </div>
          <p className="font-bold tabular-nums">{formatRupiah(product.price * n)}</p>
        </div>
        <div className="mt-5 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => ref.current.close()}>
            Batal
          </Button>
          <Button className="flex-1" onClick={confirm}>
            Tambah ke keranjang
          </Button>
        </div>
      </div>
    </dialog>
  );
}
