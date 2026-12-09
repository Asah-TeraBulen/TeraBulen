import { useEffect, useId, useRef } from "react";
import { Package } from "lucide-react";
import { formatRupiah } from "../lib/format.js";
import { Button } from "./ui.jsx";

// Konfirmasi sebelum barang masuk keranjang. Bottom sheet di HP, dialog tengah di desktop.
// Esc dan klik latar menutup lewat close(), jadi onClose selalu terpanggil dari event "close".
export default function ConfirmAddDialog({ product, qty, open, onConfirm, onClose }) {
  const ref = useRef();
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function confirm() {
    // Dialog sudah tertutup = klik kedua dari klik ganda; jangan tambah lagi.
    if (!ref.current.open) return;
    ref.current.close();
    onConfirm();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
      className="m-0 mt-auto w-full max-w-none rounded-t-2xl bg-white p-0 text-navy shadow-soft backdrop:bg-navy/40 lg:m-auto lg:max-w-[400px] lg:rounded-card"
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
              {qty} × {product.unit}
            </p>
          </div>
          <p className="shrink-0 font-bold tabular-nums">{formatRupiah(product.price * qty)}</p>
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
