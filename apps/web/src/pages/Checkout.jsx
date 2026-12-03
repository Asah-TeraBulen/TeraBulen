import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { QrCode, Store, Truck } from "lucide-react";
import { clearCart, getCart } from "../lib/cart.js";
import { useToast } from "../components/ui.jsx";

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const savedUser = JSON.parse(
    localStorage.getItem("terabulen_user") || "null",
  );
  const [items, setItems] = useState([]);
  const [deliveryMethod, setDeliveryMethod] = useState(
    location.state?.deliveryMethod || "antar",
  );
  const [address, setAddress] = useState(savedUser?.address || "");
  const [receiverName, setReceiverName] = useState(savedUser?.name || "");
  const [receiverPhone, setReceiverPhone] = useState(savedUser?.phone || "");

  useEffect(() => {
    const cartItems = getCart();
    if (cartItems.length === 0) {
      navigate("/keranjang");
      return;
    }
    setItems(cartItems);
  }, [navigate]);

  function handleUseCurrentLocation() {
    setAddress("Jl. Manisi No. 45, Kel. Cipadung, Kec. Cibiru, Kota Bandung");
    toast?.("Lokasi saat ini berhasil diisi");
  }

  function handleSubmitOrder(e) {
    e.preventDefault();
    clearCart();
    toast?.("Pesanan berhasil dibuat! Silakan selesaikan pembayaran QRIS.");
    navigate("/");
  }

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shippingCost =
    deliveryMethod === "ambil" || subtotal >= 100000 ? 0 : 10000;
  const grandTotal = subtotal + shippingCost;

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
                        Gratis · buka 07.00–21.00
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
                    className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-navy hover:bg-slate-50"
                  >
                    Pakai lokasi saya
                  </button>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    Bisa diantar
                  </span>
                  <span className="text-xs text-meta">± 1,8 km dari toko</span>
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
                    {shippingCost === 0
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
                  Rp {grandTotal.toLocaleString("id-ID")}
                </span>
              </div>
              <button
                type="submit"
                className="btn-primary h-11 w-full justify-center rounded-full text-sm font-semibold"
              >
                Buat pesanan
              </button>
            </section>
          </div>
        </form>
      </div>
    </div>
  );
}
