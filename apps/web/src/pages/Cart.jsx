import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router";
import { Box, Minus, Plus, Store, Trash2, Truck } from "lucide-react";
import { api } from "../lib/api.js";
import {
  getCart,
  removeFromCart,
  saveCart,
  shippingFor,
  updateCartQty,
} from "../lib/cart.js";
import EmptyState from "../components/EmptyState.jsx";
import { isOwner, useAuth } from "../lib/auth.js";
import { useToast } from "../components/toast.js";

export default function Cart() {
  const { user } = useAuth();
  const owner = isOwner(user);
  const [items, setItems] = useState(() => (owner ? [] : getCart()));
  const [deliveryMethod, setDeliveryMethod] = useState("antar"); // 'antar' | 'ambil'
  const navigate = useNavigate();
  const toast = useToast();
  const { store } = useOutletContext() ?? {};

  useEffect(() => {
    if (owner) return;
    const local = getCart();
    if (!local.length) return;
    api("/cart/validate", {
      method: "POST",
      body: { items: local.map((i) => ({ product_id: Number(i.id), qty: i.qty, price: i.price })) },
    })
      .then((res) => {
        const fresh = new Map(res.items.map((line) => [line.product.id, line]));
        // Barang yang habis dipesan pembeli lain tetap disimpan dengan stok 0 supaya pembeli melihatnya dan menghapusnya sendiri.
        const soldOut = new Set(res.adjusted.filter((a) => a.reason === "out_of_stock").map((a) => a.product_id));
        const synced = local.flatMap((item) => {
          const line = fresh.get(Number(item.id));
          if (line) {
            return [{
              id: line.product.id,
              name: line.product.name,
              unit: line.product.unit_label || line.product.unit,
              price: line.product.price,
              image_url: line.product.image_url,
              stock: line.product.stock,
              qty: line.qty,
            }];
          }
          return soldOut.has(Number(item.id)) ? [{ ...item, stock: 0 }] : [];
        });
        saveCart(synced);
        setItems(synced);
        if (soldOut.size > 0) {
          toast?.("Ada barang yang habis. Hapus dulu sebelum checkout.");
        } else if (res.adjusted.length > 0) {
          toast?.("Beberapa harga atau stok barang diperbarui.");
        }
      })
      .catch(() => {});
  }, [toast, owner]);

  function handleQty(id, delta) {
    setItems(updateCartQty(id, delta));
  }

  function handleRemove(id) {
    setItems(removeFromCart(id));
  }

  const available = items.filter((item) => item.stock !== 0);
  const hasSoldOut = available.length < items.length;
  const totalCount = available.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = available.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shippingCost = shippingFor(subtotal, deliveryMethod, store);
  const grandTotal = shippingCost == null ? null : subtotal + shippingCost;
  const remainingForFree = store ? Math.max(0, store.free_shipping_min - subtotal) : 0;

  if (owner) {
    return (
      <div className="page py-12">
        <EmptyState
          title="Keranjang hanya untuk pembeli."
          hint="Akun pemilik bisa melihat toko, tapi tidak bisa berbelanja."
        >
          <Link to="/dashboard-pemilik" className="btn-primary rounded-full px-6">
            Buka dashboard
          </Link>
        </EmptyState>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="page py-12">
        <EmptyState
          title="Keranjang belanja masih kosong."
          hint="Yuk pilih sembako dan kebutuhan harianmu dulu."
        >
          <Link to="/katalog" className="btn-primary rounded-full px-6">
            Mulai belanja
          </Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[#FBE4E8]/40 via-white to-[#FDF2E9]/40 py-6 lg:py-10">
      <div className="page">
        <h1 className="mb-6 text-2xl font-bold text-navy">
          Keranjang, {totalCount} barang
        </h1>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-3.5 lg:col-span-7">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 rounded-2xl bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="flex items-center gap-4">
                  <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#FBE4E8]/60 text-meta">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt=""
                        loading="lazy"
                        className="size-full bg-white object-contain p-1"
                      />
                    ) : (
                        <Box size={24} />
                    )}
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-navy sm:text-base">
                      {item.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-meta">
                      {item.unit} · Rp {item.price.toLocaleString("id-ID")}
                    </p>

                    {item.stock === 0 ? (
                      <span className="mt-3 inline-block rounded-full bg-bad-tint px-2.5 py-0.5 text-xs font-bold text-bad">
                        Habis
                      </span>
                    ) : (
                    <div className="mt-3 inline-flex items-center gap-3 rounded-full border border-line px-2 py-1">
                      <button
                        type="button"
                        onClick={() => handleQty(item.id, -1)}
                        aria-label="Kurangi jumlah"
                        className="flex size-6 items-center justify-center rounded-full text-navy hover:bg-slate-100"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="min-w-4 text-center text-xs font-bold text-navy">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQty(item.id, 1)}
                        disabled={item.qty >= item.stock}
                        aria-label="Tambah jumlah"
                        className="flex size-6 items-center justify-center rounded-full bg-[#C82D65] text-white hover:brightness-95 disabled:opacity-40"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(item.id)}
                  aria-label="Hapus barang"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full border border-rose-100 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="mb-3 text-base font-bold text-navy">Cara terima</h2>

            <div className="space-y-2.5">
              <label
                onClick={() => setDeliveryMethod("antar")}
                className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition ${
                  deliveryMethod === "antar"
                    ? "border-navy bg-[#FBE4E8]/40"
                    : "border-line bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Truck size={20} className="text-navy" />
                  <div>
                    <p className="text-sm font-bold text-navy">Antar</p>
                    <p className="text-xs text-meta">
                      Maks. 5 km dari toko · ongkir Rp 10.000
                    </p>
                  </div>
                </div>
                <input
                  type="radio"
                  name="delivery"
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
                    : "border-line bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Store size={20} className="text-navy" />
                  <div>
                    <p className="text-sm font-bold text-navy">Ambil di toko</p>
                    <p className="text-xs text-meta">
                      Gratis · Jl. Manisi, Cipadung
                    </p>
                  </div>
                </div>
                <input
                  type="radio"
                  name="delivery"
                  checked={deliveryMethod === "ambil"}
                  onChange={() => setDeliveryMethod("ambil")}
                  className="size-4 accent-navy"
                />
              </label>
            </div>

            <div className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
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

            {deliveryMethod === "antar" && remainingForFree > 0 && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#FBE4E8]/60 px-3.5 py-2.5 text-xs font-medium text-navy">
                <Truck size={15} className="shrink-0" />
                <span>
                  Tambah Rp {remainingForFree.toLocaleString("id-ID")} lagi
                  untuk gratis ongkir
                </span>
              </div>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
              <span className="text-base font-bold text-navy">Total</span>
              <span className="text-lg font-extrabold text-navy">
                {grandTotal == null ? "—" : `Rp ${grandTotal.toLocaleString("id-ID")}`}
              </span>
            </div>

            <div className="mt-5 space-y-2.5">
              {hasSoldOut && (
                <p className="text-xs text-bad">Hapus barang yang habis untuk lanjut checkout.</p>
              )}
              <button
                type="button"
                disabled={hasSoldOut}
                onClick={() =>
                  navigate("/checkout", { state: { deliveryMethod } })
                }
                className="btn-primary h-11 w-full justify-center rounded-full text-sm font-semibold disabled:opacity-40"
              >
                Lanjut ke checkout
              </button>
              <Link
                to="/katalog"
                className="flex h-11 w-full items-center justify-center rounded-full border border-line bg-white text-sm font-semibold text-navy hover:bg-slate-50"
              >
                Lanjut belanja
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
