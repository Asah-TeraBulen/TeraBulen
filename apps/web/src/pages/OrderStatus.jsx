import { Link, useParams } from "react-router";
import { Check, Image as ImageIcon, MessageCircle, Store } from "lucide-react";
import { getOrders } from "../lib/mockData.js";

export default function OrderStatus() {
  const { id } = useParams();
  const order = getOrders().find((o) => o.id === id) || getOrders()[0];
  const isPickup = order.deliveryMethod === "ambil";

  // Tahapan timeline menyesuaikan Antar vs Ambil di toko (Sesuai Gambar Figma)
  const steps = [
    {
      key: "menunggu",
      label: "Menunggu pembayaran",
      time: order.date,
      done: true,
    },
    {
      key: "dicek",
      label: "Pembayaran dicek",
      time: order.proofUploadedAt || "Menunggu verifikasi",
      done: order.status !== "menunggu_pembayaran",
    },
    {
      key: "disiapkan",
      label: "Pesanan disiapkan",
      time:
        order.status === "disiapkan" || order.status === "selesai"
          ? "Sedang diproses"
          : "-",
      active:
        order.status === "disiapkan" || order.status === "menunggu_verifikasi",
      done: order.status === "selesai",
    },
    {
      key: "pengiriman",
      label: isPickup ? "Siap diambil" : "Sedang diantar",
      time: order.status === "selesai" ? "Selesai" : "-",
      done: order.status === "selesai",
    },
    {
      key: "selesai",
      label: "Selesai",
      time: order.status === "selesai" ? order.date : "-",
      done: order.status === "selesai",
    },
  ];

  const subtotal = order.items.reduce((sum, it) => sum + it.price * it.qty, 0);

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#FBE4E8]/40 via-white to-white py-6 lg:py-10">
      <div className="page">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-navy">Pesanan #{order.id}</h1>
          <Link
            to="/pesanan"
            className="text-xs font-semibold text-navy underline sm:text-sm"
          >
            Lihat semua pesanan
          </Link>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Kolom Kiri: Banner Status & Timeline Vertikal */}
          <div className="space-y-5 lg:col-span-7">
            <section className="rounded-3xl bg-white p-5 shadow-xs sm:p-6">
              <span className="inline-block rounded-full bg-[#FBE4E8] px-3 py-1 text-xs font-bold text-navy">
                {order.status === "selesai" ? "Selesai" : "Disiapkan"}
              </span>
              <p className="mt-2.5 text-sm font-bold text-navy">
                {order.status === "selesai"
                  ? "Pesanan telah selesai diterima."
                  : "Toko sedang menyiapkan barangmu."}
              </p>
            </section>

            {/* Timeline Vertikal */}
            <section className="rounded-3xl bg-white p-6 shadow-xs">
              <h2 className="mb-5 text-base font-bold text-navy">
                Status pesanan
              </h2>

              <div className="space-y-0">
                {steps.map((step, idx) => {
                  const isLast = idx === steps.length - 1;
                  return (
                    <div
                      key={step.key}
                      className="relative flex gap-4 pb-6 last:pb-0"
                    >
                      {!isLast && (
                        <span
                          className={`absolute top-7 left-3.5 h-full w-0.5 -translate-x-1/2 ${
                            step.done ? "bg-emerald-500" : "bg-line"
                          }`}
                        />
                      )}

                      {/* Titik Bulat Status */}
                      <div className="relative z-10 flex size-7 shrink-0 items-center justify-center">
                        {step.done ? (
                          <span className="flex size-7 items-center justify-center rounded-full bg-emerald-600 text-white">
                            <Check size={15} strokeWidth={2.5} />
                          </span>
                        ) : step.active ? (
                          <span className="flex size-7 items-center justify-center rounded-full bg-navy">
                            <span className="size-2.5 rounded-full bg-white" />
                          </span>
                        ) : (
                          <span className="size-7 rounded-full border-2 border-line bg-white" />
                        )}
                      </div>

                      <div className="pt-0.5">
                        <p
                          className={`text-sm font-bold ${step.done || step.active ? "text-navy" : "text-meta"}`}
                        >
                          {step.label}
                        </p>
                        <p className="text-xs text-meta">{step.time}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Kolom Kanan: Rincian Barang, Alamat / Ambil di Toko, Bukti Bayar, WA */}
          <div className="space-y-4 lg:col-span-5">
            <section className="rounded-3xl bg-white p-6 shadow-xs">
              <h2 className="mb-3 text-base font-bold text-navy">Barang</h2>
              <div className="space-y-2 text-xs sm:text-sm">
                {order.items.map((it) => (
                  <div key={it.id} className="flex justify-between">
                    <span className="text-meta">
                      {it.name} × {it.qty}
                    </span>
                    <span className="font-bold text-navy">
                      Rp {(it.price * it.qty).toLocaleString("id-ID")}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-1.5 border-t border-line pt-3 text-xs sm:text-sm">
                <div className="flex justify-between text-meta">
                  <span>Subtotal</span>
                  <span>Rp {subtotal.toLocaleString("id-ID")}</span>
                </div>
                <div className="flex justify-between text-meta">
                  <span>Ongkos kirim</span>
                  <span>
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

            {/* Info Antar vs Ambil di Toko */}
            <section className="rounded-3xl bg-white p-5 shadow-xs">
              {isPickup ? (
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FBE4E8] text-navy">
                    <Store size={18} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-navy">
                      Ambil di toko
                    </h3>
                    <p className="mt-0.5 text-xs text-meta">
                      Ruko Raoseun House Kav. VII, Jl. Manisi · buka 07.00–21.00
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <h3 className="text-sm font-bold text-navy">
                    Antar ke alamat
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-meta">
                    {order.address}
                  </p>
                  <p className="mt-1 text-xs text-meta">
                    {order.distance || "± 1,8 km dari toko"}
                  </p>
                </div>
              )}
            </section>

            {/* Bukti Bayar Terkirim */}
            <section className="flex items-center gap-3.5 rounded-3xl bg-white p-5 shadow-xs">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#FBE4E8] text-navy">
                <ImageIcon size={20} />
              </span>
              <div>
                <p className="text-sm font-bold text-navy">
                  Bukti bayar terkirim
                </p>
                <p className="text-xs text-meta">
                  {order.proofUploadedAt || order.date}
                </p>
              </div>
            </section>

            {/* Tombol WhatsApp Toko */}
            <a
              href="https://wa.me/6282118854212"
              target="_blank"
              rel="noreferrer"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-line bg-white text-xs font-bold text-navy shadow-2xs hover:bg-slate-50 sm:text-sm"
            >
              <MessageCircle size={17} />
              Hubungi toko lewat WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
