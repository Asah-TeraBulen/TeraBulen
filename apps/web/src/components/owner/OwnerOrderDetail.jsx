import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Image as ImageIcon, Maximize2, MessageCircle, X } from "lucide-react";
import { api } from "../../lib/api.js";
import { formatRupiah } from "../../lib/format.js";
import { useToast } from "../ui.jsx";

const REJECT_REASONS = [
  { code: "amount_mismatch", label: "Nominal tidak sesuai" },
  { code: "unreadable", label: "Bukti tidak terbaca" },
  { code: "not_received", label: "Pembayaran belum masuk ke rekening" },
  { code: "insufficient_stock", label: "Stok barang tidak mencukupi" },
  { code: "other", label: "Lainnya" },
];

const NEXT_ACTION_BUTTON = {
  mark_out_for_delivery: { status: "out_for_delivery", label: "Tandai sedang diantar" },
  mark_ready_for_pickup: { status: "ready_for_pickup", label: "Tandai siap diambil" },
  mark_completed: { status: "completed", label: "Tandai selesai" },
};

function formatDateTime(iso) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default function OwnerOrderDetail({ orderId, onBack, onUpdated }) {
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [zoomProof, setZoomProof] = useState(false);
  const [reason, setReason] = useState(REJECT_REASONS[0].code);
  const [customNote, setCustomNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setOrder(await api(`/admin/orders/${orderId}`));
    } catch {}
    setLoading(false);
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAccept() {
    setBusy(true);
    try {
      const updated = await api(`/admin/orders/${order.id}/verify`, { method: "POST" });
      setOrder(updated);
      toast?.(`Pembayaran pesanan ${order.code} diterima.`);
      onUpdated?.();
    } catch (err) {
      toast?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmReject(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const updated = await api(`/admin/orders/${order.id}/reject`, {
        method: "POST",
        body: { reason, message: customNote.trim() || null },
      });
      setOrder(updated);
      setRejectOpen(false);
      toast?.(`Pesanan ${order.code} ditolak dan dibatalkan.`);
      onUpdated?.();
    } catch (err) {
      toast?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleNextStage(nextStatus) {
    setBusy(true);
    try {
      const updated = await api(`/admin/orders/${order.id}/status`, {
        method: "POST",
        body: { status: nextStatus },
      });
      setOrder(updated);
      toast?.(`Status pesanan ${order.code} diperbarui.`);
      onUpdated?.();
    } catch (err) {
      toast?.(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !order) {
    return <div className="h-80 animate-pulse rounded-3xl bg-white p-6 shadow-soft" />;
  }

  if (!order) {
    return (
      <div>
        <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-meta">
          <ArrowLeft size={16} /> Pesanan
        </button>
        <p className="rounded-3xl bg-white p-6 text-sm text-meta shadow-soft">Pesanan tidak ditemukan.</p>
      </div>
    );
  }

  const nextAction = NEXT_ACTION_BUTTON[order.next_action];
  const phone = order.customer?.phone || order.recipient_phone;

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-meta hover:text-navy sm:text-sm"
      >
        <ArrowLeft size={16} />
        Pesanan
      </button>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-navy">Pesanan {order.code}</h1>
          <span className="rounded-full bg-warn-tint px-3 py-1 text-xs font-bold text-warn">
            {order.status}
          </span>
          <span className="text-xs text-meta">Masuk {formatDateTime(order.created_at)}</span>
        </div>

        {order.status === "awaiting_verification" && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => setRejectOpen(true)}
              className="btn-danger h-10 px-5 text-xs font-bold sm:text-sm"
            >
              Tolak
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleAccept}
              className="btn-primary h-10 px-5 text-xs font-bold sm:text-sm"
            >
              Terima pembayaran
            </button>
          </div>
        )}

        {nextAction && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleNextStage(nextAction.status)}
            className="btn-primary h-10 px-5 text-xs font-bold sm:text-sm"
          >
            {nextAction.label}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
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
                  {order.items.map((item) => (
                    <tr key={item.product_id}>
                      <td className="py-3 font-medium text-navy">
                        {item.name}
                        {!item.stock_sufficient && (
                          <span className="ml-2 rounded-full bg-bad-tint px-2 py-0.5 text-[10px] font-bold text-bad">
                            Stok sisa {item.current_stock}
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-meta">{item.qty}</td>
                      <td className="py-3 font-bold text-navy">{formatRupiah(item.price)}</td>
                      <td className="py-3 text-right font-bold text-navy">{formatRupiah(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 space-y-1.5 border-t border-line pt-3.5 text-xs sm:text-sm">
              <div className="flex justify-between text-meta">
                <span>Subtotal</span>
                <span className="font-bold text-navy">{formatRupiah(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-meta">
                <span>Ongkos kirim</span>
                <span className="font-bold text-navy">
                  {order.shipping_fee === 0 ? "Gratis" : formatRupiah(order.shipping_fee)}
                </span>
              </div>
              <div className="flex justify-between pt-1 text-base font-extrabold text-navy">
                <span>Total</span>
                <span>{formatRupiah(order.total)}</span>
              </div>
            </div>
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-6">
            <h2 className="mb-4 text-base font-bold text-navy">Pembeli dan pengiriman</h2>
            <dl className="space-y-3 text-xs sm:text-sm">
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Nama</dt>
                <dd className="col-span-2 font-semibold text-navy">{order.customer?.name}</dd>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Warung</dt>
                <dd className="col-span-2 font-semibold text-navy">{order.customer?.shop_name || "-"}</dd>
              </div>
              <div className="grid grid-cols-3 items-center gap-2">
                <dt className="text-meta">Nomor HP</dt>
                <dd className="col-span-2 flex flex-wrap items-center justify-between gap-2 font-semibold text-navy">
                  <span>{phone}</span>
                  <a
                    href={`https://wa.me/${String(phone).replace(/^0/, "62")}`}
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
                  {order.fulfillment === "delivery" ? "Antar ke alamat" : "Ambil di toko"}
                </dd>
              </div>
              {order.delivery && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <dt className="text-meta">Alamat</dt>
                    <dd className="col-span-2 font-semibold text-navy">{order.delivery.address}</dd>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <dt className="text-meta">Jarak</dt>
                    <dd className="col-span-2 font-semibold text-navy">
                      ± {Number(order.delivery.distance_km).toLocaleString("id-ID")} km
                    </dd>
                  </div>
                </>
              )}
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Catatan</dt>
                <dd className="col-span-2 text-navy">{order.note || "-"}</dd>
              </div>
            </dl>
          </section>
        </div>

        <section className="rounded-3xl bg-white p-5 shadow-soft sm:p-6 lg:col-span-5">
          <h2 className="mb-4 text-base font-bold text-navy">Bukti bayar</h2>

          {order.payment_proof ? (
            <>
              {order.payment_proof.image_url ? (
                <img
                  src={order.payment_proof.image_url}
                  alt={`Bukti bayar ${order.code}`}
                  className="aspect-[4/5] w-full rounded-2xl bg-cream object-contain"
                />
              ) : (
                <p className="rounded-2xl bg-cream p-5 text-sm text-meta">Foto bukti belum bisa dimuat. Muat ulang halaman.</p>
              )}
              <p className="mt-3 text-xs text-meta">
                Dikirim {formatDateTime(order.payment_proof.uploaded_at)}
              </p>
              {order.payment_proof.image_url && (
                <button
                  type="button"
                  onClick={() => setZoomProof(true)}
                  className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-navy hover:underline"
                >
                  <Maximize2 size={14} />
                  Buka ukuran penuh
                </button>
              )}
            </>
          ) : (
            <div className="flex aspect-[4/5] w-full flex-col items-center justify-center rounded-2xl bg-cream text-meta">
              <ImageIcon size={32} strokeWidth={1.5} />
              <span className="mt-2 text-xs">Belum ada bukti bayar</span>
            </div>
          )}

          <div className="mt-3 rounded-2xl bg-cream p-4">
            <p className="text-lg font-extrabold text-navy">{formatRupiah(order.total)}</p>
            <p className="mt-0.5 text-xs text-meta">
              Nominal di bukti harus sama dengan angka ini.
            </p>
          </div>
        </section>
      </div>

      {rejectOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[1px]"
          onClick={() => setRejectOpen(false)}
        >
          <form
            onSubmit={handleConfirmReject}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-navy">
              Tolak pembayaran pesanan {order.code}?
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-meta">
              Pesanan akan dibatalkan dan stoknya kembali. Pembeli melihat alasannya dan perlu membuat pesanan baru.
            </p>

            <div className="mt-4">
              <p className="mb-2.5 text-xs font-bold text-navy">Alasan</p>
              <div className="space-y-2.5">
                {REJECT_REASONS.map((item) => (
                  <label
                    key={item.code}
                    className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-navy sm:text-sm"
                  >
                    <input
                      type="radio"
                      name="rejectReason"
                      checked={reason === item.code}
                      onChange={() => setReason(item.code)}
                      className="size-4 accent-navy"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-bold text-navy">
                Pesan untuk pembeli <span className="font-normal text-meta">(opsional)</span>
              </label>
              <textarea
                rows={2}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Misal: nominal yang masuk kurang Rp 5.000"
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
              <button type="submit" disabled={busy} className="btn-danger h-10 px-5 text-xs font-bold sm:text-sm">
                Tolak pembayaran
              </button>
            </div>
          </form>
        </div>
      )}

      {zoomProof && order.payment_proof && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/70 p-4"
          onClick={() => setZoomProof(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-3xl bg-white p-5"
          >
            <button
              type="button"
              onClick={() => setZoomProof(false)}
              className="absolute top-4 right-4 rounded-full bg-slate-100 p-2 text-navy"
            >
              <X size={18} />
            </button>
            <p className="mb-3 text-sm font-bold text-navy">Bukti Bayar {order.code}</p>
            <img
              src={order.payment_proof.image_url}
              alt={`Bukti bayar ${order.code}`}
              className="max-h-[70dvh] w-full rounded-2xl bg-cream object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
