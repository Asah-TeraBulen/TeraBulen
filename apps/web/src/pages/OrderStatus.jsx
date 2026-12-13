import { useState } from "react";
import { Link, Navigate, useOutletContext, useParams } from "react-router";
import { Check, Image as ImageIcon, MessageCircle, Store } from "lucide-react";
import { useAuth } from "../lib/auth.js";
import { useApi } from "../lib/useApi.js";
import { formatRupiah, hoursToday, REJECT_TEXT } from "../lib/format.js";
import EmptyState from "../components/EmptyState.jsx";

const STEP_LABELS = {
  created: "Pesanan dibuat",
  proof_uploaded: "Bukti bayar diunggah",
  verified: "Pembayaran diverifikasi",
  prepared: "Pesanan disiapkan",
  out_for_delivery: "Sedang diantar",
  ready_for_pickup: "Siap diambil",
  completed: "Selesai",
};

const STATUS_BANNER = {
  awaiting_payment: { label: "Menunggu pembayaran", msg: "Segera selesaikan pembayaran QRIS dan unggah buktinya." },
  awaiting_verification: { label: "Menunggu verifikasi", msg: "Bukti bayar sudah diterima. Pemilik toko sedang mengeceknya." },
  payment_rejected: {
    label: "Bukti bayar ditolak",
    msg: "Pesanan ini dibatalkan. Untuk memesan lagi, masukkan barang ke keranjang. Kalau sudah transfer, hubungi toko lewat WhatsApp.",
  },
  processing: { label: "Disiapkan", msg: "Toko sedang menyiapkan barangmu." },
  out_for_delivery: { label: "Sedang diantar", msg: "Pesanan sedang dalam perjalanan ke alamatmu." },
  ready_for_pickup: { label: "Siap diambil", msg: "Pesanan siap diambil di toko." },
  completed: { label: "Selesai", msg: "Pesanan telah selesai diterima." },
  expired: { label: "Kedaluwarsa", msg: "Batas waktu pembayaran 1 jam sudah lewat." },
  cancelled: { label: "Dibatalkan", msg: "Pesanan ini sudah kamu batalkan." },
};

function formatDateTime(iso) {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default function OrderStatus() {
  const { id } = useParams();
  const { user } = useAuth();
  const { store } = useOutletContext() ?? {};
  const { data: order, loading, error, reload } = useApi(`/orders/${id}`);
  // Disimpan per URL: setelah muat ulang, signed URL baru dicoba lagi.
  const [failedProofUrl, setFailedProofUrl] = useState(null);

  if (!user) return <Navigate to="/masuk" replace />;

  if (loading && !order) {
    return (
      <div className="page py-10">
        <div className="h-96 rounded-3xl skeleton p-6 shadow-xs" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="page py-10">
        <EmptyState
          error={error?.status !== 404}
          title={error?.status === 404 ? "Pesanan tidak ditemukan." : "Status pesanan belum bisa dimuat."}
          hint={error?.message}
        >
          <div className="flex gap-2">
            {error?.status !== 404 && (
              <button type="button" onClick={reload} className="btn-secondary">
                Coba lagi
              </button>
            )}
            <Link to="/pesanan" className="btn-primary">
              Lihat semua pesanan
            </Link>
          </div>
        </EmptyState>
      </div>
    );
  }

  const isPickup = order.fulfillment === "pickup";
  const banner = STATUS_BANNER[order.status] ?? { label: order.status, msg: "" };
  const hours = hoursToday(store?.opening_hours);
  const needsProof = order.status === "awaiting_payment";
  const proofUrl = order.payment_proof?.image_url;
  const proofShown = Boolean(proofUrl) && proofUrl !== failedProofUrl;

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#FBE4E8]/40 via-white to-white py-6 lg:py-10">
      <div className="page">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-navy">Pesanan {order.code}</h1>
          <Link
            to="/pesanan"
            className="text-xs font-semibold text-navy underline sm:text-sm"
          >
            Lihat semua pesanan
          </Link>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-5 lg:col-span-7">
            <section className="rounded-3xl bg-white p-5 shadow-xs sm:p-6">
              <span className="inline-block rounded-full bg-[#FBE4E8] px-3 py-1 text-xs font-bold text-navy">
                {banner.label}
              </span>
              <p className="mt-2.5 text-sm font-bold text-navy">{banner.msg}</p>
              {needsProof && (
                <Link
                  to={`/pembayaran/${order.id}`}
                  className="btn-primary mt-4 inline-flex h-10 items-center justify-center rounded-full px-5 text-xs font-bold"
                >
                  Bayar & unggah bukti
                </Link>
              )}
            </section>

            {order.rejection && (
              <section aria-labelledby="alasan-tolak" className="rounded-3xl bg-bad-tint p-5 sm:p-6">
                <h2 id="alasan-tolak" className="text-base font-bold text-bad">
                  Alasan penolakan
                </h2>
                <p className="mt-2 text-sm font-bold text-navy">
                  {REJECT_TEXT[order.rejection.reason] ?? order.rejection.reason}
                </p>
                {order.rejection.message && (
                  <p className="mt-1 text-sm text-navy">Catatan toko: {order.rejection.message}</p>
                )}
                <p className="mt-2 text-xs text-meta">
                  Ditolak {formatDateTime(order.rejection.rejected_at)}
                </p>
              </section>
            )}

            <section className="rounded-3xl bg-white p-6 shadow-xs">
              <h2 className="mb-5 text-base font-bold text-navy">Status pesanan</h2>
              <div className="space-y-0">
                {order.timeline.map((step, idx) => {
                  const isLast = idx === order.timeline.length - 1;
                  const done = step.state === "done";
                  const active = step.state === "current";
                  return (
                    <div
                      key={step.step}
                      className="step-in relative flex gap-4 pb-6 last:pb-0"
                      style={{ "--delay": `${idx * 80}ms` }}
                    >
                      {!isLast && (
                        <span
                          className={`absolute top-7 left-3.5 h-full w-0.5 -translate-x-1/2 ${
                            done ? "line-grow bg-emerald-500" : "bg-line"
                          }`}
                          style={done ? { "--delay": `${150 + idx * 120}ms` } : undefined}
                        />
                      )}

                      <div className="relative z-10 flex size-7 shrink-0 items-center justify-center">
                        {done ? (
                          <span className="flex size-7 items-center justify-center rounded-full bg-emerald-600 text-white">
                            <Check size={15} strokeWidth={2.5} />
                          </span>
                        ) : active ? (
                          <span className="flex size-7 items-center justify-center rounded-full bg-navy">
                            <span className="size-2.5 rounded-full bg-white" />
                          </span>
                        ) : (
                          <span className="size-7 rounded-full border-2 border-line bg-white" />
                        )}
                      </div>

                      <div className="pt-0.5">
                        <p className={`text-sm font-bold ${done || active ? "text-navy" : "text-meta"}`}>
                          {STEP_LABELS[step.step] ?? step.step}
                        </p>
                        <p className="text-xs text-meta">
                          {step.at ? formatDateTime(step.at) : active ? "Sedang berlangsung" : "-"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <section className="rounded-3xl bg-white p-6 shadow-xs">
              <h2 className="mb-3 text-base font-bold text-navy">Barang</h2>
              <div className="space-y-2 text-xs sm:text-sm">
                {order.items.map((it) => (
                  <div key={it.product_id} className="flex justify-between">
                    <span className="text-meta">
                      {it.name} × {it.qty}
                    </span>
                    <span className="font-bold text-navy">
                      {formatRupiah(it.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-1.5 border-t border-line pt-3 text-xs sm:text-sm">
                <div className="flex justify-between text-meta">
                  <span>Subtotal</span>
                  <span>{formatRupiah(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-meta">
                  <span>Ongkos kirim</span>
                  <span>
                    {order.shipping_fee === 0 ? "Gratis" : formatRupiah(order.shipping_fee)}
                  </span>
                </div>
                <div className="flex justify-between pt-1 text-base font-extrabold text-navy">
                  <span>Total</span>
                  <span>{formatRupiah(order.total)}</span>
                </div>
              </div>
            </section>

            <section className="rounded-3xl bg-white p-5 shadow-xs">
              {isPickup ? (
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FBE4E8] text-navy">
                    <Store size={18} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-navy">Ambil di toko</h3>
                    <p className="mt-0.5 text-xs text-meta">
                      {store?.address || "Grosir Tera Bulen"}{hours ? ` · buka ${hours}` : ""}
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <h3 className="text-sm font-bold text-navy">Antar ke alamat</h3>
                  <p className="mt-1 text-xs leading-relaxed text-meta">
                    {order.delivery?.address}
                  </p>
                  {order.delivery?.distance_km != null && (
                    <p className="mt-1 text-xs text-meta">
                      ± {Number(order.delivery.distance_km).toLocaleString("id-ID")} km dari toko
                    </p>
                  )}
                </div>
              )}
            </section>

            {order.payment_proof && (
              <section className="flex items-center gap-3.5 rounded-3xl bg-white p-5 shadow-xs">
                {proofShown ? (
                  <a
                    href={proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Lihat bukti bayar ${order.code} ukuran penuh`}
                    className="shrink-0 rounded-photo"
                  >
                    <img
                      src={proofUrl}
                      alt={`Bukti bayar ${order.code}`}
                      onError={() => setFailedProofUrl(proofUrl)}
                      className="size-16 rounded-photo bg-cream object-cover"
                    />
                  </a>
                ) : (
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#FBE4E8] text-navy">
                    <ImageIcon size={20} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-navy">Bukti bayar terkirim</p>
                  <p className="text-xs text-meta">
                    {formatDateTime(order.payment_proof.uploaded_at)}
                  </p>
                  {!proofShown && (
                    <p className="mt-1 text-xs text-meta">Foto bukti belum bisa dimuat. Muat ulang halaman.</p>
                  )}
                </div>
              </section>
            )}

            {store?.whatsapp && (
              <a
                href={`https://wa.me/${store.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-line bg-white text-xs font-bold text-navy shadow-2xs hover:bg-slate-50 sm:text-sm"
              >
                <MessageCircle size={17} />
                Hubungi toko lewat WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
