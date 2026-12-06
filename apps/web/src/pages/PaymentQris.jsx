import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Copy, Download, QrCode, Upload } from "lucide-react";
import { getOrders, updateOrderStatus } from "../lib/mockData.js";
import { useToast } from "../components/ui.jsx";

export default function PaymentQris() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const order = getOrders().find((o) => o.id === id) || getOrders()[0];
  const [proofFile, setProofFile] = useState(null);

  function handleCopyTotal() {
    navigator.clipboard?.writeText(String(order.total));
    toast?.("Nominal pembayaran berhasil disalin");
  }

  function handleUploadProof(e) {
    e.preventDefault();
    if (!proofFile) return;

    const nowText = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());

    updateOrderStatus(order.id, {
      status: "menunggu_verifikasi",
      proofUploadedAt: nowText,
      rejectReason: null,
    });

    toast?.("Bukti bayar terkirim! Menunggu verifikasi toko.");
    navigate(`/pesanan/${order.id}`);
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#FBE4E8]/40 via-white to-white py-6 lg:py-10">
      <div className="page">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-navy">Pembayaran</h1>
          <p className="mt-0.5 text-xs text-meta sm:text-sm">
            Pesanan #{order.id}
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Kolom Kiri: Nominal & QR Code */}
          <div className="space-y-5 lg:col-span-7">
            <section className="rounded-3xl bg-white p-6 text-center shadow-xs">
              <p className="text-xs text-meta">Pesanan #{order.id}</p>
              <p className="mt-2 text-3xl font-extrabold text-navy">
                Rp {order.total.toLocaleString("id-ID")}
              </p>
              <p className="mt-1 text-xs text-meta">Total yang harus dibayar</p>

              <button
                type="button"
                onClick={handleCopyTotal}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-navy hover:bg-slate-50"
              >
                <Copy size={14} />
                Salin nominal
              </button>

              <div className="mt-5 rounded-xl bg-amber-100/80 px-4 py-3 text-left text-xs font-medium text-amber-900">
                Bayar sebelum 1 jam dari waktu pemesanan. Setelah itu pesanan
                dibatalkan otomatis.
              </div>
            </section>

            {/* Kartu QRIS */}
            <section className="flex flex-col items-center rounded-3xl bg-white p-6 text-center shadow-xs">
              <div className="flex size-56 items-center justify-center rounded-2xl border-2 border-dashed border-line bg-slate-50 p-4">
                <QrCode size={176} strokeWidth={1.4} className="text-navy" />
              </div>
              <p className="mt-4 text-xs font-bold tracking-wide text-navy uppercase">
                TOKO TERA BULEN
              </p>

              <button
                type="button"
                onClick={() => toast?.("Gambar QRIS disimpan")}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-white text-xs font-semibold text-navy hover:bg-slate-50"
              >
                <Download size={15} />
                Simpan gambar QRIS
              </button>
            </section>
          </div>

          {/* Kolom Kanan: Upload Bukti Bayar */}
          <form
            onSubmit={handleUploadProof}
            className="rounded-3xl bg-white p-6 shadow-xs lg:col-span-5"
          >
            <h2 className="mb-3.5 text-base font-bold text-navy">
              Bukti bayar
            </h2>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-rose-200 bg-[#FBE4E8]/40 px-4 py-10 text-center transition hover:bg-[#FBE4E8]/60">
              <Upload size={24} className="mb-2 text-navy" />
              <span className="text-xs font-bold text-navy">
                {proofFile ? proofFile.name : "Pilih foto bukti bayar"}
              </span>
              <span className="mt-1 text-[11px] text-meta">
                JPG atau PNG, maks. 5 MB
              </span>
              <input
                type="file"
                accept="image/png, image/jpeg"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>

            <p className="mt-3 text-xs text-meta">
              {proofFile
                ? "Foto siap dikirim."
                : "Pilih foto bukti bayar dulu."}
            </p>

            <button
              type="submit"
              disabled={!proofFile}
              className="btn-primary mt-4 h-11 w-full justify-center rounded-full text-sm font-semibold disabled:opacity-50"
            >
              Kirim bukti bayar
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
