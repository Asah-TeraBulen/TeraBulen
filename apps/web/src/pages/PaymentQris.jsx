import { useState } from "react";
import { Link, Navigate, useNavigate, useOutletContext, useParams } from "react-router";
import { Copy, Download, QrCode, Upload } from "lucide-react";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.js";
import { useApi } from "../lib/useApi.js";
import { formatRupiah } from "../lib/format.js";
import EmptyState from "../components/EmptyState.jsx";
import { useToast } from "../components/toast.js";

const MAX_PROOF_BYTES = 4 * 1024 * 1024;

export default function PaymentQris() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { store } = useOutletContext() ?? {};
  const [proofFile, setProofFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const { data: order, loading, error: loadError, reload } = useApi(`/orders/${id}`);

  if (!user) return <Navigate to="/masuk" replace />;

  if (loading && !order) {
    return (
      <div className="page py-10">
        <div className="h-80 rounded-3xl skeleton p-6 shadow-xs" />
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="page py-10">
        <EmptyState
          error={loadError?.status !== 404}
          title={loadError?.status === 404 ? "Pesanan tidak ditemukan." : "Pesanan belum bisa dimuat."}
          hint={loadError?.message || "Periksa koneksi lalu coba lagi."}
        >
          <div className="flex gap-2">
            {loadError?.status !== 404 && (
              <button type="button" onClick={reload} className="btn-secondary">
                Coba lagi
              </button>
            )}
            <Link to="/pesanan" className="btn-primary">
              Ke pesanan saya
            </Link>
          </div>
        </EmptyState>
      </div>
    );
  }

  const canUpload = order.status === "awaiting_payment";

  function handleCopyTotal() {
    navigator.clipboard?.writeText(String(order.total));
    toast?.("Nominal pembayaran berhasil disalin");
  }

  async function handleUploadProof(e) {
    e.preventDefault();
    if (!proofFile || !canUpload) return;
    setError(null);
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("image", proofFile);
      await api(`/orders/${order.id}/payment-proof`, { method: "POST", body: form });
      toast?.("Bukti bayar terkirim! Menunggu verifikasi toko.");
      navigate(`/pesanan/${order.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel() {
    setError(null);
    setCancelling(true);
    try {
      await api(`/orders/${order.id}/cancel`, { method: "POST" });
      toast?.("Pesanan dibatalkan.");
      navigate(`/pesanan/${order.id}`);
    } catch (err) {
      setError(err.message);
      setConfirmCancel(false);
      reload?.();
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#FBE4E8]/40 via-white to-white py-6 lg:py-10">
      <div className="page">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-navy">Pembayaran</h1>
          <p className="mt-0.5 text-xs text-meta sm:text-sm">
            Pesanan {order.code}
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-5 lg:col-span-7">
            <section className="step-in rounded-3xl bg-white p-6 text-center shadow-xs">
              <p className="text-xs text-meta">Pesanan {order.code}</p>
              <p className="mt-2 text-3xl font-extrabold text-navy">
                {formatRupiah(order.total)}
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

              {order.status === "expired" || order.status === "cancelled" ? (
                <div className="mt-5 rounded-xl bg-bad-tint px-4 py-3 text-left text-xs font-medium text-bad">
                  {order.status === "cancelled" ? "Pesanan ini sudah dibatalkan." : "Batas bayar sudah lewat."} Silakan buat pesanan baru.
                </div>
              ) : order.rejection ? (
                <div className="mt-5 rounded-xl bg-bad-tint px-4 py-3 text-left text-xs font-medium text-bad">
                  Bukti bayar ditolak: {order.rejection.message || order.rejection.reason}. Pesanan ini dibatalkan. Silakan buat pesanan baru.
                </div>
              ) : (
                <div className="mt-5 rounded-xl bg-amber-100/80 px-4 py-3 text-left text-xs font-medium text-amber-900">
                  Bayar sebelum 1 jam dari waktu pemesanan. Setelah itu pesanan dibatalkan otomatis.
                </div>
              )}
            </section>

            <section className="step-in flex flex-col items-center rounded-3xl bg-white p-6 text-center shadow-xs" style={{ "--delay": "80ms" }}>
              <div className="flex size-56 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-slate-50 p-4">
                {store?.qris_image_url ? (
                  <img
                    src={store.qris_image_url}
                    alt="QRIS Toko"
                    className="size-full object-contain"
                  />
                ) : (
                  <QrCode size={176} strokeWidth={1.4} className="text-navy" />
                )}
              </div>
              <p className="mt-4 text-xs font-bold tracking-wide text-navy uppercase">
                {store?.qris_merchant_name || store?.name || "TOKO TERA BULEN"}
              </p>

              {store?.qris_image_url && (
                <a
                  href={store.qris_image_url}
                  download
                  className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-white text-xs font-semibold text-navy hover:bg-slate-50"
                >
                  <Download size={15} />
                  Simpan gambar QRIS
                </a>
              )}
            </section>
          </div>

          <form
            onSubmit={handleUploadProof}
            className="rounded-3xl bg-white p-6 shadow-xs lg:col-span-5"
          >
            <h2 className="mb-3.5 text-base font-bold text-navy">Bukti bayar</h2>

            {!canUpload ? (
              <div className="space-y-4">
                <p className="text-xs text-meta">
                  Pesanan ini berstatus <strong>{order.status}</strong> dan tidak sedang menunggu bukti bayar.
                </p>
                <Link
                  to={`/pesanan/${order.id}`}
                  className="btn-primary flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold"
                >
                  Lihat status pesanan
                </Link>
              </div>
            ) : (
              <>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-rose-200 bg-[#FBE4E8]/40 px-4 py-10 text-center transition hover:bg-[#FBE4E8]/60">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Pratinjau bukti bayar"
                      className="mb-3 max-h-72 w-auto rounded-[20px] object-contain"
                    />
                  ) : (
                    <Upload size={24} className="mb-2 text-navy" />
                  )}
                  <span className="text-xs font-bold text-navy">
                    {proofFile ? proofFile.name : "Pilih foto bukti bayar"}
                  </span>
                  <span className="mt-1 text-[11px] text-meta">
                    {proofFile ? "Ketuk untuk ganti foto" : "JPG, PNG, atau WebP, maks. 4 MB"}
                  </span>
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      // Dicek di sini: Vercel menolak body > 4,5 MB sebelum sampai ke API, tanpa pesan yang jelas.
                      const tooBig = file && file.size > MAX_PROOF_BYTES;
                      setError(tooBig ? "Ukuran foto lebih dari 4 MB." : null);
                      setProofFile(tooBig ? null : file);
                      if (previewUrl) URL.revokeObjectURL(previewUrl);
                      setPreviewUrl(file && !tooBig ? URL.createObjectURL(file) : null);
                    }}
                    className="sr-only"
                  />
                </label>

                <p className="mt-3 text-xs text-meta">
                  {proofFile ? "Foto siap dikirim." : "Pilih foto bukti bayar dulu."}
                </p>

                {error && (
                  <p role="alert" className="mt-3 text-xs font-medium text-bad">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!proofFile || submitting}
                  className="btn-primary mt-4 h-11 w-full justify-center rounded-full text-sm font-semibold disabled:opacity-50"
                >
                  {submitting ? "Mengirim…" : "Kirim bukti bayar"}
                </button>

                {confirmCancel ? (
                  <div className="mt-4 rounded-2xl border border-line p-4">
                    <p className="text-xs font-medium text-navy">
                      Batalkan pesanan {order.code}? Pesanan yang dibatalkan tidak bisa dibayar lagi.
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(false)}
                        disabled={cancelling}
                        className="btn-secondary h-10 justify-center rounded-full text-xs font-semibold"
                      >
                        Tidak
                      </button>
                      <button
                        type="button"
                        onClick={handleCancel}
                        disabled={cancelling}
                        className="btn-danger h-10 justify-center rounded-full text-xs font-semibold disabled:opacity-50"
                      >
                        {cancelling ? "Membatalkan…" : "Ya, batalkan"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    disabled={submitting}
                    className="mt-3 h-10 w-full rounded-full text-xs font-semibold text-bad hover:bg-bad-tint disabled:opacity-50"
                  >
                    Batalkan pesanan
                  </button>
                )}
              </>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
