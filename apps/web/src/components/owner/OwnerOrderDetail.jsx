import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Image as ImageIcon, Maximize2, MessageCircle } from "lucide-react";
import { api } from "../../lib/api.js";
import { formatRupiah } from "../../lib/format.js";
import { Badge } from "../ui.jsx";
import { useToast } from "../toast.js";
import { CloseButton, Dialog, LoadError, StatusBadge } from "./shared.jsx";
import { actionError, FULFILLMENT_LABELS, SHEET, waLink } from "./helpers.js";

const REJECT_REASONS = [
  { code: "amount_mismatch", label: "Nominal tidak sesuai" },
  { code: "unreadable", label: "Bukti tidak terbaca" },
  { code: "not_received", label: "Pembayaran belum masuk ke rekening" },
  { code: "insufficient_stock", label: "Stok barang tidak mencukupi" },
  { code: "other", label: "Lainnya" },
];

const NEXT_ACTION_BUTTON = {
  mark_out_for_delivery: {
    status: "out_for_delivery",
    label: "Tandai sedang diantar",
  },
  mark_ready_for_pickup: {
    status: "ready_for_pickup",
    label: "Tandai siap diambil",
  },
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

export default function OwnerOrderDetail({ orderId, backLabel = "Pesanan", onBack, onOpenOrder, onUpdated }) {
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [zoomProof, setZoomProof] = useState(false);
  // Alasan tidak dipilih otomatis, supaya pembeli tidak membaca alasan yang salah karena pemilik terburu-buru.
  const [reason, setReason] = useState("");
  const [customNote, setCustomNote] = useState("");
  // Setelah terima/tolak: pesanan berikutnya yang menunggu, atau "done" kalau antrean kosong.
  const [next, setNext] = useState(null);
  // Terima hanya aktif setelah foto bukti benar-benar tampil di layar.
  const [proofShown, setProofShown] = useState(false);
  const [proofFailed, setProofFailed] = useState(false);
  const headingRef = useRef(null);

  const fetchOrder = useCallback(
    () =>
      api(`/admin/orders/${orderId}`).then(setOrder, (err) => {
        setOrder(null);
        setLoadError(err.status === 404 ? "notfound" : "failed");
      }),
    [orderId],
  );

  // Induk memberi key={orderId}, jadi state awal sudah bersih; effect cukup mengambil data.
  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  function load() {
    setLoadError(null);
    setNext(null);
    setProofShown(false);
    setProofFailed(false);
    fetchOrder();
  }

  // Pembaca layar dan keyboard mulai dari judul pesanan, bukan dari <body>.
  const loadedId = order?.id;
  useEffect(() => {
    if (loadedId) headingRef.current?.focus();
  }, [loadedId]);

  async function findNext(currentId) {
    try {
      const res = await api("/admin/orders?status=awaiting_verification&page=1&limit=2");
      const rest = res.items.filter((o) => o.id !== currentId);
      setNext(
        rest.length
          ? {
              id: rest[0].id,
              code: rest[0].code,
              remaining: res.total - (res.items.length - rest.length),
            }
          : "done",
      );
    } catch {
      setNext(null);
    }
  }

  async function runAction(request, successText) {
    setBusy(true);
    try {
      const updated = await request();
      setOrder(updated);
      toast?.(successText);
      onUpdated?.();
      return updated;
    } catch (err) {
      toast?.(actionError(err), { error: true });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleAccept() {
    const ok = await runAction(
      () => api(`/admin/orders/${order.id}/verify`, { method: "POST" }),
      `Pembayaran pesanan ${order.code} diterima.`,
    );
    if (ok) findNext(order.id);
  }

  async function handleConfirmReject(e) {
    e.preventDefault();
    const ok = await runAction(
      () =>
        api(`/admin/orders/${order.id}/reject`, {
          method: "POST",
          body: { reason, message: customNote.trim() || null },
        }),
      `Pesanan ${order.code} ditolak dan dibatalkan.`,
    );
    if (ok) {
      setRejectOpen(false);
      findNext(order.id);
    }
  }

  function handleNextStage(nextStatus) {
    runAction(
      () =>
        api(`/admin/orders/${order.id}/status`, {
          method: "POST",
          body: { status: nextStatus },
        }),
      `Status pesanan ${order.code} diperbarui.`,
    );
  }

  function openReject() {
    setReason(order.items.some((i) => !i.stock_sufficient) ? "insufficient_stock" : "");
    setCustomNote("");
    setRejectOpen(true);
  }

  const backButton = (
    <button
      type="button"
      onClick={onBack}
      className="mb-4 inline-flex min-h-11 items-center gap-2 font-bold text-meta hover:text-navy lg:min-h-6"
    >
      <ArrowLeft size={16} aria-hidden />
      {backLabel}
    </button>
  );

  if (loadError) {
    return (
      <div>
        {backButton}
        <div className="card p-6">
          {loadError === "notfound" ? (
            <p className="text-body text-meta lg:text-body-d">Pesanan tidak ditemukan.</p>
          ) : (
            <LoadError text="Pesanan gagal dimuat. Periksa koneksi, lalu coba lagi." onRetry={load} />
          )}
        </div>
      </div>
    );
  }

  if (!order) {
    return <div aria-busy="true" aria-label="Memuat pesanan" className="h-80 rounded-card shadow-soft skeleton" />;
  }

  const nextAction = NEXT_ACTION_BUTTON[order.next_action];
  const phone = order.customer?.phone || order.recipient_phone;
  const verifying = order.status === "awaiting_verification";
  const acceptLabel = `Terima ${formatRupiah(order.total)}`;
  const canAccept = proofShown && !busy;
  // Setelah memutuskan, langkah utama adalah bukti berikutnya; tahap pengiriman turun jadi tombol sekunder
  // supaya ketukan kedua di posisi yang sama tidak memajukan status pesanan.
  const nextOrder = next && next !== "done" ? next : null;
  const stageClass = next ? "btn-secondary font-bold" : "btn-primary";
  const proofHint = !order.payment_proof
    ? "Pembeli belum mengirim bukti bayar."
    : proofFailed || !order.payment_proof.image_url
      ? "Tombol Terima aktif setelah foto bukti tampil."
      : !proofShown
        ? "Memuat foto bukti…"
        : null;

  return (
    <div className={verifying || nextAction || nextOrder ? "pb-36 lg:pb-0" : ""}>
      {backButton}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 ref={headingRef} tabIndex={-1} className="text-heading font-bold text-navy focus:outline-none lg:text-2xl">
            Pesanan {order.code}
          </h1>
          <StatusBadge status={order.status} />
          {order.price_tier === "wholesale" && <Badge tone="active">Harga warung</Badge>}
          <span className="text-meta lg:text-meta-d">Masuk {formatDateTime(order.created_at)}</span>
        </div>

        {verifying && (
          <div className="hidden items-center gap-2.5 lg:flex">
            <button type="button" disabled={busy} onClick={openReject} className="btn-danger font-bold">
              Tolak
            </button>
            <button type="button" disabled={!canAccept} onClick={handleAccept} className="btn-primary">
              {acceptLabel}
            </button>
          </div>
        )}
        {verifying && proofHint && <p className="hidden w-full text-right text-meta-d text-meta lg:block">{proofHint}</p>}

        {(nextAction || nextOrder) && (
          <div className="hidden items-center gap-2.5 lg:flex">
            {nextAction && (
              <button type="button" disabled={busy} onClick={() => handleNextStage(nextAction.status)} className={stageClass}>
                {nextAction.label}
              </button>
            )}
            {nextOrder && (
              <button type="button" onClick={() => onOpenOrder?.(nextOrder.id)} className="btn-primary">
                Periksa berikutnya: {nextOrder.code}
              </button>
            )}
          </div>
        )}
      </div>

      {next && (
        <p role="status" className="mb-6 rounded-card border border-line bg-white p-4 text-navy">
          {next === "done" ? (
            <span className="font-bold">Semua bukti bayar sudah diperiksa.</span>
          ) : (
            <>
              Masih ada <span className="font-bold">{next.remaining}</span> bukti bayar yang perlu diperiksa.
            </>
          )}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <section className="card p-5 lg:p-6">
            <h2 className="mb-4 text-title font-bold text-navy">Barang</h2>
            <ul className="divide-y divide-line">
              {order.items.map((item) => (
                <li key={item.product_id} className="flex items-start justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-navy">{item.name}</p>
                    <p className="text-meta lg:text-meta-d">
                      {item.qty} × {formatRupiah(item.price)}
                    </p>
                    {!item.stock_sufficient && (
                      <span className="mt-1 inline-flex rounded-full bg-bad-tint px-2 py-0.5 font-bold text-bad">
                        Stok sisa {item.current_stock}
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-navy tabular-nums">{formatRupiah(item.subtotal)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-2 space-y-1.5 border-t border-line pt-3.5">
              <div className="flex justify-between text-meta">
                <dt>Subtotal</dt>
                <dd className="font-bold text-navy tabular-nums">{formatRupiah(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-meta">
                <dt>Ongkos kirim</dt>
                <dd className="font-bold text-navy tabular-nums">
                  {order.shipping_fee === 0 ? "Gratis" : formatRupiah(order.shipping_fee)}
                </dd>
              </div>
              <div className="flex justify-between pt-1 text-title font-bold text-navy">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatRupiah(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="card p-5 lg:p-6">
            <h2 className="mb-4 text-title font-bold text-navy">Pembeli dan pengiriman</h2>
            <dl className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Nama</dt>
                <dd className="col-span-2 font-bold text-navy">{order.customer?.name}</dd>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <dt className="text-meta">Warung</dt>
                <dd className="col-span-2 font-bold text-navy">{order.customer?.shop_name || "-"}</dd>
              </div>
              <div className="grid grid-cols-3 items-center gap-2">
                <dt className="text-meta">Nomor HP</dt>
                <dd className="col-span-2 flex flex-wrap items-center justify-between gap-2 font-bold text-navy">
                  <span>{phone}</span>
                  <a
                    href={waLink(phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 font-bold text-navy hover:underline lg:min-h-6"
                  >
                    <MessageCircle size={15} aria-hidden />
                    Chat WhatsApp
                  </a>
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2 border-t border-line pt-3">
                <dt className="text-meta">Cara terima</dt>
                <dd className="col-span-2 font-bold text-navy">{FULFILLMENT_LABELS[order.fulfillment]}</dd>
              </div>
              {order.delivery && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <dt className="text-meta">Alamat</dt>
                    <dd className="col-span-2 font-bold text-navy">{order.delivery.address}</dd>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <dt className="text-meta">Jarak</dt>
                    <dd className="col-span-2 font-bold text-navy">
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

        {/* Di HP bukti bayar tampil paling atas: pemilik mencocokkan nominal lalu langsung menekan tombol di bawah. */}
        <section className="card order-first p-5 lg:order-none lg:col-span-5 lg:p-6">
          <h2 className="mb-4 text-title font-bold text-navy">Bukti bayar</h2>

          <div className="mb-3 rounded-field bg-cream p-4">
            <p className="text-heading font-bold text-navy tabular-nums">{formatRupiah(order.total)}</p>
            <p className="mt-0.5 text-meta lg:text-meta-d">Nominal di bukti harus sama dengan angka ini.</p>
          </div>

          {order.payment_proof ? (
            <>
              {order.payment_proof.image_url && !proofFailed ? (
                <button
                  type="button"
                  disabled={!proofShown}
                  onClick={() => setZoomProof(true)}
                  aria-label={`Perbesar bukti bayar ${order.code}`}
                  className="block w-full cursor-zoom-in rounded-photo disabled:cursor-default"
                >
                  <img
                    src={order.payment_proof.image_url}
                    alt={`Bukti bayar ${order.code}`}
                    onLoad={() => setProofShown(true)}
                    onError={() => setProofFailed(true)}
                    className="aspect-[4/5] max-h-[55dvh] w-full rounded-photo bg-cream object-contain"
                  />
                </button>
              ) : (
                <div className="flex flex-col items-start gap-3 rounded-photo bg-cream p-5">
                  <p className="text-meta">Foto bukti belum bisa dimuat.</p>
                  <button type="button" onClick={load} className="btn-secondary">
                    Muat ulang foto
                  </button>
                </div>
              )}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-meta lg:text-meta-d">Dikirim {formatDateTime(order.payment_proof.uploaded_at)}</p>
                {proofShown && (
                  <button
                    type="button"
                    onClick={() => setZoomProof(true)}
                    className="inline-flex min-h-11 items-center gap-2 font-bold text-navy hover:underline lg:min-h-6"
                  >
                    <Maximize2 size={14} aria-hidden />
                    Buka ukuran penuh
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex aspect-[4/5] max-h-[60dvh] w-full flex-col items-center justify-center rounded-photo bg-cream text-meta">
              <ImageIcon size={32} strokeWidth={1.5} aria-hidden />
              <span className="mt-2">Belum ada bukti bayar</span>
            </div>
          )}
        </section>
      </div>

      {(verifying || nextAction || nextOrder) && (
        <div className="fixed inset-x-0 bottom-0 z-20 grid gap-2 border-t border-line bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
          {verifying ? (
            <>
              {proofHint && <p className="text-center text-meta">{proofHint}</p>}
              <div className="grid grid-cols-[auto_1fr] gap-2">
                <button type="button" disabled={busy} onClick={openReject} className="btn-danger font-bold">
                  Tolak
                </button>
                <button type="button" disabled={!canAccept} onClick={handleAccept} className="btn-primary">
                  {acceptLabel}
                </button>
              </div>
            </>
          ) : (
            <>
              {nextOrder && (
                <button type="button" onClick={() => onOpenOrder?.(nextOrder.id)} className="btn-primary w-full">
                  Periksa berikutnya: {nextOrder.code}
                </button>
              )}
              {nextAction && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleNextStage(nextAction.status)}
                  className={`${stageClass} w-full`}
                >
                  {nextAction.label}
                </button>
              )}
            </>
          )}
        </div>
      )}

      <Dialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        label={`Tolak pembayaran pesanan ${order.code}`}
        className={`${SHEET} lg:max-w-md`}
      >
        <form onSubmit={handleConfirmReject} className="p-6">
          <h2 className="text-heading font-bold text-navy">Tolak pembayaran pesanan {order.code}?</h2>
          <p className="mt-1 text-meta lg:text-meta-d">
            Pesanan akan dibatalkan dan stoknya kembali. Pembeli melihat alasannya dan perlu membuat pesanan baru.
          </p>

          <fieldset className="mt-4">
            <legend className="mb-2.5 font-bold text-navy">Alasan</legend>
            <div className="space-y-1">
              {REJECT_REASONS.map((item) => (
                <label key={item.code} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-navy lg:min-h-8">
                  <input
                    type="radio"
                    name="rejectReason"
                    checked={reason === item.code}
                    required
                    onChange={() => setReason(item.code)}
                    className="size-5 accent-navy"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-4 block">
            <span className="mb-1.5 block font-bold text-navy">
              Pesan untuk pembeli{" "}
              <span className="font-medium text-meta">{reason === "other" ? "(wajib untuk Lainnya)" : "(opsional)"}</span>
            </span>
            <textarea
              rows={2}
              required={reason === "other"}
              maxLength={500}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Contoh: nominal yang masuk kurang Rp 5.000"
              className="w-full rounded-field border border-line p-3 text-base placeholder:text-meta focus:outline-2 focus:outline-navy lg:text-body-d"
            />
          </label>

          <p className="mt-3 rounded-field bg-cream p-3 text-meta lg:text-meta-d">
            {reason ? (
              <>
                Pembeli akan melihat: “{REJECT_REASONS.find((r) => r.code === reason)?.label}
                {customNote.trim() ? `. ${customNote.trim()}` : ""}”
              </>
            ) : (
              "Pilih alasan. Pembeli akan membaca alasan ini."
            )}
          </p>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
            <button type="button" onClick={() => setRejectOpen(false)} className="btn-secondary">
              Batal
            </button>
            <button
              type="submit"
              disabled={busy || !reason || (reason === "other" && !customNote.trim())}
              className="btn-danger font-bold"
            >
              Tolak pembayaran
            </button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={zoomProof && !!order.payment_proof}
        onClose={() => setZoomProof(false)}
        label={`Bukti bayar ${order.code}`}
        className="m-auto h-[calc(100dvh-2rem)] max-h-none w-[calc(100%-2rem)] max-w-3xl rounded-card"
      >
        <div className="flex h-full flex-col p-4 lg:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-bold text-navy">Bukti bayar {order.code}</p>
            <CloseButton onClick={() => setZoomProof(false)} />
          </div>
          <img
            src={order.payment_proof?.image_url}
            alt={`Bukti bayar ${order.code}`}
            className="min-h-0 w-full flex-1 rounded-photo bg-cream object-contain"
          />
        </div>
      </Dialog>
    </div>
  );
}
