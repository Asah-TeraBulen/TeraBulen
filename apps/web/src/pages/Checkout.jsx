import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router";
import { QrCode, Store, Truck } from "lucide-react";
import { clearCart, getCart, shippingFor } from "../lib/cart.js";
import { api } from "../lib/api.js";
import { hoursToday } from "../lib/format.js";
import { useToast } from "../components/ui.jsx";
import { isOwner, useAuth } from "../lib/auth.jsx";

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const { user: savedUser } = useAuth();
  const { store } = useOutletContext();
  const [items, setItems] = useState([]);
  const [deliveryMethod, setDeliveryMethod] = useState(
    location.state?.deliveryMethod || "antar",
  );
  const [address, setAddress] = useState("");
  const [receiverName, setReceiverName] = useState(savedUser?.name || "");
  const [receiverPhone, setReceiverPhone] = useState(savedUser?.phone || "");
  const [coords, setCoords] = useState(null);
  const [delivery, setDelivery] = useState(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState(null);
  const [tooManyUnpaid, setTooManyUnpaid] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const cartItems = getCart();
    // Pemilik tidak bisa berbelanja; /keranjang menampilkan penolakannya.
    // Barang habis (stok 0) harus dihapus dulu di keranjang.
    if (isOwner(savedUser) || cartItems.length === 0 || cartItems.some((i) => i.stock === 0)) {
      navigate("/keranjang", { replace: true });
      return;
    }
    setItems(cartItems);
  }, [navigate, savedUser]);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shippingCost = shippingFor(subtotal, deliveryMethod, store);
  const grandTotal = shippingCost == null ? null : subtotal + shippingCost;
  const pickupHours = hoursToday(store?.opening_hours);

  if (!savedUser) return <Navigate to="/masuk" replace />;

  // Koordinat dari GPS perangkat, lalu jaraknya dicek server; alamat tetap diketik pembeli.
  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      toast?.("Perangkat ini tidak bisa membaca lokasi.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        try {
          setDelivery(await api("/delivery/check", { method: "POST", body: { ...point, subtotal } }));
          setCoords(point);
        } catch (err) {
          toast?.(err.message);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        toast?.("Izin lokasi ditolak. Aktifkan lokasi di browser, lalu coba lagi.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function handleSubmitOrder(e) {
    e.preventDefault();
    const isDelivery = deliveryMethod === "antar";
    if (isDelivery && !coords) {
      setError("Tekan \"Pakai lokasi saya\" dulu supaya jarak antar bisa dicek.");
      return;
    }
    if (isDelivery && delivery && !delivery.deliverable) {
      setError(`Alamat di luar jangkauan antar ${delivery.radius_km} km. Pilih ambil di toko.`);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const order = await api("/orders", {
        method: "POST",
        body: {
          items: items.map((i) => ({ product_id: Number(i.id), qty: i.qty, price: i.price })),
          fulfillment: isDelivery ? "delivery" : "pickup",
          address: isDelivery ? address.trim() : null,
          lat: isDelivery ? coords.lat : null,
          lng: isDelivery ? coords.lng : null,
          recipient_name: receiverName.trim(),
          recipient_phone: receiverPhone.trim(),
        },
      });
      clearCart();
      toast?.(`Pesanan ${order.code} dibuat. Bayar dengan QRIS dalam 1 jam.`);
      navigate(`/pembayaran/${order.id}`);
    } catch (err) {
      if (err.code === "INSUFFICIENT_STOCK") {
        // Keranjang memvalidasi ulang dan menandai barang yang habis.
        toast?.(err.message);
        navigate("/keranjang");
        return;
      }
      setError(err.message);
      setTooManyUnpaid(err.code === "TOO_MANY_UNPAID_ORDERS");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#FBE4E8]/40 via-white to-white py-6 lg:py-10">
      <div className="page">
        <h1 className="mb-6 text-2xl font-bold text-navy">Checkout</h1>

        <form
          onSubmit={handleSubmitOrder}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8"
        >
          <div className="space-y-5 lg:col-span-7">
            <section className="rounded-3xl bg-white p-5 shadow-xs sm:p-6">
              <h2 className="mb-3.5 text-base font-bold text-navy">
                Cara terima
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  onClick={() => setDeliveryMethod("antar")}
                  className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition ${
                    deliveryMethod === "antar"
                      ? "border-navy bg-[#FBE4E8]/40"
                      : "border-line"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Truck size={20} className="text-navy" />
                    <div>
                      <p className="text-sm font-bold text-navy">
                        Antar ke alamat
                      </p>
                      <p className="text-xs text-meta">Maks. 5 km dari toko</p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="checkoutDelivery"
                    checked={deliveryMethod === "antar"}
                    onChange={() => setDeliveryMethod("antar")}
                    className="size-4 accent-navy"
                  />
                </label>

                <label
                  onClick={() => setDeliveryMethod("ambil")}
                  className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition ${
                    deliveryMethod === "ambil"
                      ? "border-navy bg-[#FBE4E8]/40"
                      : "border-line"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Store size={20} className="text-navy" />
                    <div>
                      <p className="text-sm font-bold text-navy">
                        Ambil di toko
                      </p>
                      <p className="text-xs text-meta">
                        {pickupHours ? `Gratis · buka ${pickupHours}` : "Gratis"}
                      </p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="checkoutDelivery"
                    checked={deliveryMethod === "ambil"}
                    onChange={() => setDeliveryMethod("ambil")}
                    className="size-4 accent-navy"
                  />
                </label>
              </div>
            </section>

            {deliveryMethod === "antar" && (
              <section className="rounded-3xl bg-white p-5 shadow-xs sm:p-6">
                <h2 className="mb-3 text-base font-bold text-navy">
                  Alamat antar
                </h2>
                <label className="mb-1.5 block text-xs font-semibold text-navy">
                  Alamat lengkap
                </label>
                <textarea
                  rows={3}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Nama jalan, nomor rumah, patokan"
                  className="w-full rounded-2xl border border-line p-3.5 text-sm placeholder:text-meta focus:outline-2 focus:outline-navy"
                />
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={locating}
                    className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-navy hover:bg-slate-50 disabled:opacity-60"
                  >
                    {locating ? "Membaca lokasi…" : "Pakai lokasi saya"}
                  </button>
                  {delivery && (
                    <>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          delivery.deliverable
                            ? "bg-ok-tint text-ok"
                            : "bg-bad-tint text-bad"
                        }`}
                      >
                        {delivery.deliverable
                          ? "Bisa diantar"
                          : `Di luar jangkauan ${delivery.radius_km} km`}
                      </span>
                      <span className="text-xs text-meta">
                        ± {delivery.distance_km.toLocaleString("id-ID")} km dari toko
                      </span>
                    </>
                  )}
                </div>
              </section>
            )}

            <section className="rounded-3xl bg-white p-5 shadow-xs sm:p-6">
              <h2 className="mb-3.5 text-base font-bold text-navy">Penerima</h2>
              <div className="space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-navy">
                    Nama
                  </label>
                  <input
                    type="text"
                    required
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    placeholder="Nama penerima"
                    className="h-11 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-navy">
                    Nomor HP
                  </label>
                  <input
                    type="tel"
                    required
                    value={receiverPhone}
                    onChange={(e) => setReceiverPhone(e.target.value)}
                    placeholder="08xx xxxx xxxx"
                    className="h-11 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                  />
                </div>
              </div>
            </section>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <section className="rounded-3xl bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold text-navy">Pesanan</h2>
                <Link
                  to="/keranjang"
                  className="text-xs font-semibold text-navy underline"
                >
                  Ubah
                </Link>
              </div>

              <div className="divide-y divide-line">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between py-2.5 text-xs sm:text-sm"
                  >
                    <div>
                      <p className="font-bold text-navy">{item.name}</p>
                      <p className="text-xs text-meta">
                        {item.qty} x Rp {item.price.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <p className="font-bold text-navy">
                      Rp {(item.qty * item.price).toLocaleString("id-ID")}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-xs sm:text-sm">
                <div className="flex justify-between text-meta">
                  <span>Subtotal</span>
                  <span className="font-bold text-navy">
                    Rp {subtotal.toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="flex justify-between text-meta">
                  <span>Ongkos kirim</span>
                  <span className="font-bold text-navy">
                    {shippingCost == null
                      ? "—"
                      : shippingCost === 0
                        ? "Gratis"
                        : `Rp ${shippingCost.toLocaleString("id-ID")}`}
                  </span>
                </div>
              </div>
            </section>

            <section className="flex items-start gap-3.5 rounded-3xl bg-white p-5 shadow-xs">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FBE4E8] text-navy">
                <QrCode size={20} />
              </span>
              <div>
                <h3 className="text-sm font-bold text-navy">
                  Bayar dengan QRIS
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-meta">
                  QRIS muncul setelah pesanan dibuat. Batas bayar 1 jam.
                </p>
              </div>
            </section>

            <section className="rounded-3xl bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm text-meta">Total</span>
                <span className="text-xl font-extrabold text-navy">
                  {grandTotal == null ? "—" : `Rp ${grandTotal.toLocaleString("id-ID")}`}
                </span>
              </div>
              {error && (
                <p role="alert" className="mb-3 text-sm font-medium text-bad">
                  {error}
                  {tooManyUnpaid && (
                    <>
                      {" "}
                      <Link to="/pesanan" className="font-bold underline">
                        Buka Pesanan saya
                      </Link>
                    </>
                  )}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary h-11 w-full justify-center rounded-full text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? "Memproses…" : "Buat pesanan"}
              </button>
            </section>
          </div>
        </form>
      </div>
    </div>
  );
}
