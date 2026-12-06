import { useState } from "react";
import {
  ArrowLeft,
  Image as ImageIcon,
  Maximize2,
  MessageCircle,
  X,
} from "lucide-react";
import { useToast } from "../ui.jsx";

const REJECT_REASONS = [
  "Nominal tidak sesuai",
  "Bukti tidak terbaca",
  "Pembayaran belum masuk ke rekening",
  "Lainnya",
];

export default function OwnerOrderDetail({ order, onBack, onUpdateStatus }) {
  const toast = useToast();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [zoomProof, setZoomProof] = useState(false);
  const [reason, setReason] = useState(REJECT_REASONS[0]);
  const [customNote, setCustomNote] = useState("");

  const subtotal = order.items.reduce((sum, it) => sum + it.price * it.qty, 0);

  function handleAccept() {
    onUpdateStatus(order.id, "disiapkan");
    toast?.(`Pembayaran pesanan #${order.id} diterima.`);
    onBack();
  }

  function handleConfirmReject(e) {
    e.preventDefault();
    const fullReason = customNote.trim()
      ? `${reason} (${customNote.trim()})`
      : reason;
    onUpdateStatus(order.id, "ditolak", fullReason);
    setRejectOpen(false);
    toast?.(
      `Pesanan #${order.id} ditolak. Pembeli diminta unggah ulang bukti bayar.`,
    );
    onBack();
  }

  return (
    <div>
      {/* Tombol Kembali */}
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-meta hover:text-navy sm:text-sm"
      >
        <ArrowLeft size={16} />
        Pesanan
      </button>

      {/* Header Detail Pesanan */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-navy">Pesanan #{order.id}</h1>
          <span className="rounded-full bg-warn-tint px-3 py-1 text-xs font-bold text-warn">
            {order.statusLabel}
          </span>
          <span className="text-xs text-meta">Masuk {order.createdAt}</span>
        </div>

        {order.status === "perlu_verifikasi" && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRejectOpen(true)}
              className="btn-danger h-10 px-5 text-xs font-bold sm:text-sm"
            >
              Tolak
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="btn-primary h-10 px-5 text-xs font-bold sm:text-sm"
            >
              Terima pembayaran
            </button>
          </div>
        )}
      </div>

      {/* Layout 2 Kolom (Kiri: Barang & Pembeli, Kanan: Bukti Bayar) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* Kartu Barang */}
          <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-6">
            <h2 className="mb-4 text-base font-bold text-navy">Barang</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line text-xs font-medium text-meta">
                    <th className="pb-2.5">Barang</th>
                    <th className="pb-2.5">Jumlah</th>
                    <th className="pb-2.5">Harga</th>
                    <th className="pb-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {order.items.map((item, i) => (
                    <tr key={i}>
                      <td className="py-3 font-medium text-navy">
                        {item.name}
                      </td>
                      <td className="py-3 text-meta">{item.qty}</td>
                      <td className="py-3 font-bold text-navy">
                        Rp {item.price.toLocaleString("id-ID")}
                      </td>
                      <td className="py-3 text-right font-bold text-navy">
                        Rp {(item.qty * item.price).toLocaleString("id-ID")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 space-y-1.5 border-t border-line pt-3.5 text-xs sm:text-sm">
              <div className="flex justify-between text-meta">
                <span>Subtotal</span>
                <span className="font-bold text-navy">
                  Rp {subtotal.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex justify-between text-meta">
                <span>Ongkos kirim</span>
                <span className="font-bold text-navy">
                  {order.shippingCost === 0
                    ? "Gratis"
                    : `Rp ${order.shippingCost.toLocaleString("id-ID")}`}
                </span>
              </div>
              <div className="flex justify-between pt-1 text-base font-extrabold text-navy">
                <span>Total</span>
                <span>Rp {order.total.toLocaleString("id-ID")}</span>
              </div>
            </div>
          </section>

          {/* Kartu Pembeli dan Pengiriman */}
          <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-6">
            <h2 className="mb-4 text-base font-bold text-navy">
              Pembeli dan pengiriman
            </h2>
            <dl className="space-y-3 text-xs sm:text-sm">
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Nama</dt>
                <dd className="col-span-2 font-semibold text-navy">
                  {order.buyer}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Warung</dt>
                <dd className="col-span-2 font-semibold text-navy">
                  {order.shopName || "-"}
                </dd>
              </div>
              <div className="grid grid-cols-3 items-center gap-2">
                <dt className="text-meta">Nomor HP</dt>
                <dd className="col-span-2 flex flex-wrap items-center justify-between gap-2 font-semibold text-navy">
                  <span>{order.phone}</span>
                  <a
                    href={`https://wa.me/${order.phone.replace(/^0/, "62")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-navy hover:underline"
                  >
                    <MessageCircle size={15} />
                    Chat WhatsApp
                  </a>
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2 border-t border-line pt-3">
                <dt className="text-meta">Cara terima</dt>
                <dd className="col-span-2 font-semibold text-navy">
                  {order.method === "Antar"
                    ? "Antar ke alamat"
                    : "Ambil di toko"}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Alamat</dt>
                <dd className="col-span-2 font-semibold text-navy">
                  {order.address}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Jarak</dt>
                <dd className="col-span-2 font-semibold text-navy">
                  {order.distance || "-"}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Catatan</dt>
                <dd className="col-span-2 text-navy">{order.note || "-"}</dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Kolom Kanan: Bukti Bayar */}
        <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-6 lg:col-span-5">
          <h2 className="mb-4 text-base font-bold text-navy">Bukti bayar</h2>

          <div className="flex aspect-[4/5] w-full flex-col items-center justify-center rounded-2xl bg-cream text-meta">
            <ImageIcon size={32} strokeWidth={1.5} />
            <span className="mt-2 text-xs">Foto bukti bayar</span>
          </div>

          <p className="mt-3 text-xs text-meta">Dikirim {order.createdAt}</p>

          <div className="mt-3 rounded-2xl bg-cream p-4">
            <p className="text-lg font-extrabold text-navy">
              Rp {order.total.toLocaleString("id-ID")}
            </p>
            <p className="mt-0.5 text-xs text-meta">
              Nominal di bukti harus sama dengan angka ini.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setZoomProof(true)}
            className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-navy hover:underline"
          >
            <Maximize2 size={14} />
            Buka ukuran penuh
          </button>
        </section>
      </div>

      {/* OVERLAY 1: Dialog Tolak Pembayaran (Dengan Transisi Fade & Scale Mulus) */}
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[1px] transition-opacity duration-200 ${
          rejectOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
        onClick={() => setRejectOpen(false)}
      >
        <form
          onSubmit={handleConfirmReject}
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl transition-all duration-200 ${
            rejectOpen ? "translate-y-0 scale-100" : "translate-y-3 scale-95"
          }`}
        >
          <h3 className="text-lg font-bold text-navy">
            Tolak pembayaran pesanan #{order.id}?
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-meta">
            Pembeli akan melihat alasannya dan diminta mengunggah ulang bukti
            bayar.
          </p>

          <div className="mt-4">
            <p className="mb-2.5 text-xs font-bold text-navy">Alasan</p>
            <div className="space-y-2.5">
              {REJECT_REASONS.map((item) => (
                <label
                  key={item}
                  className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-navy sm:text-sm"
                >
                  <input
                    type="radio"
                    name="rejectReason"
                    checked={reason === item}
                    onChange={() => setReason(item)}
                    className="size-4 accent-navy"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-bold text-navy">
              Pesan untuk pembeli{" "}
              <span className="font-normal text-meta">(opsional)</span>
            </label>
            <textarea
              rows={2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Misal: nominal yang masuk Rp 180.000, kurang Rp 5.000"
              className="w-full rounded-2xl border border-line p-3 text-xs placeholder:text-meta focus:outline-2 focus:outline-navy sm:text-sm"
            />
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setRejectOpen(false)}
              className="px-4 py-2 text-xs font-bold text-navy hover:underline sm:text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-danger h-10 px-5 text-xs font-bold sm:text-sm"
            >
              Tolak pembayaran
            </button>
          </div>
        </form>
      </div>

      {/* OVERLAY 2: Modal Zoom Bukti Bayar */}
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center bg-navy/70 p-4 transition-opacity duration-200 ${
          zoomProof
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
        onClick={() => setZoomProof(false)}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`relative w-full max-w-lg rounded-3xl bg-white p-5 transition-transform duration-200 ${
            zoomProof ? "scale-100" : "scale-95"
          }`}
        >
          <button
            type="button"
            onClick={() => setZoomProof(false)}
            className="absolute top-4 right-4 rounded-full bg-slate-100 p-2 text-navy"
          >
            <X size={18} />
          </button>
          <p className="mb-3 text-sm font-bold text-navy">
            Bukti Bayar Pesanan #{order.id}
          </p>
          <div className="flex aspect-square w-full flex-col items-center justify-center rounded-2xl bg-cream text-meta">
            <ImageIcon size={48} strokeWidth={1.3} />
            <span className="mt-2 text-sm font-semibold text-navy">
              Nominal: Rp {order.total.toLocaleString("id-ID")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
