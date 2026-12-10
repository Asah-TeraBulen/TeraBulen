import { useState } from "react";
import { Link, useOutletContext, useParams } from "react-router";
import { ArrowLeft, Minus, Package, Plus, ShoppingBag } from "lucide-react";
import { useApi } from "../lib/useApi.js";
import { addToCart } from "../lib/cart.js";
import { useRequireBuyer } from "../lib/auth.jsx";
import ConfirmAddDialog from "../components/ConfirmAddDialog.jsx";
import { formatRupiah, hoursToday } from "../lib/format.js";
import EmptyState from "../components/EmptyState.jsx";
import { Badge, StockBadge, useToast } from "../components/ui.jsx";

export default function ProductDetail() {
  const { id } = useParams();
  const { store } = useOutletContext() ?? {};
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const requireBuyer = useRequireBuyer();
  const { data: product, loading, error, reload } = useApi(`/products/${id}`);

  if (loading && !product) {
    return (
      <div className="min-h-dvh bg-buyer py-6 lg:py-10">
        <div className="page">
          <div className="h-96 animate-pulse rounded-3xl bg-white p-8 shadow-soft" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="page py-10">
        <EmptyState
          error={error?.status !== 404}
          title={error?.status === 404 ? "Produk tidak ditemukan." : "Detail produk belum bisa dimuat."}
          hint={error?.status === 404 ? "Produk mungkin sudah tidak tersedia di katalog." : "Periksa koneksi lalu coba lagi."}
        >
          <div className="flex flex-wrap gap-2">
            {error?.status !== 404 && (
              <button type="button" onClick={reload} className="btn-secondary">
                Coba lagi
              </button>
            )}
            <Link to="/katalog" className="btn-primary">
              Kembali ke katalog
            </Link>
          </div>
        </EmptyState>
      </div>
    );
  }

  const out = product.stock_status === "out" || product.stock === 0;
  const unitText = product.unit_label || product.unit;
  const hours = hoursToday(store?.opening_hours);

  function handleAddToCart(n) {
    setQty(n);
    addToCart(
      {
        id: product.id,
        name: product.name,
        unit: unitText,
        price: product.price,
        image_url: product.image_url,
        stock: product.stock,
      },
      n,
    );
    toast?.(`${n}x ${product.name} masuk keranjang`);
  }

  return (
    <div className="min-h-dvh bg-buyer py-6 lg:py-10">
      <div className="page">
        <Link
          to="/katalog"
          className="mb-5 inline-flex items-center gap-2 text-xs font-semibold text-meta hover:text-navy sm:text-sm"
        >
          <ArrowLeft size={16} />
          Kembali ke katalog
        </Link>

        <div className="grid grid-cols-1 gap-6 rounded-3xl bg-white p-5 shadow-soft sm:p-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-photo bg-white">
              {product.image_url ? (
                <img
                  src={product.image_url}
                  alt={product.name}
                  className="size-full object-contain p-6 mix-blend-multiply"
                />
              ) : (
                <Package
                  size={56}
                  strokeWidth={1.3}
                  className="text-muted"
                  aria-hidden
                />
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {product.category_name && (
                  <span className="rounded-full bg-rose-tint px-3 py-1 text-xs font-semibold text-navy">
                    {product.category_name}
                  </span>
                )}
                <StockBadge
                  status={product.stock_status || (out ? "out" : "available")}
                  stock={product.stock}
                />
                {product.price_tier === "wholesale" && (
                  <Badge tone="active">Harga warung</Badge>
                )}
              </div>

              <h1 className="mt-3 text-2xl font-bold text-navy sm:text-3xl">
                {product.name}
              </h1>
              <p className="mt-1 text-xs text-meta sm:text-sm">
                Kode: {product.code} · Satuan: {unitText}
              </p>

              <div className="mt-5 rounded-2xl bg-cream p-4">
                <p className="text-xs text-meta">
                  {product.price_tier === "wholesale" ? "Harga warung" : "Harga eceran"}
                </p>
                <p className="mt-0.5 text-2xl font-extrabold text-navy tabular-nums sm:text-3xl">
                  {formatRupiah(product.price)}
                </p>
                {product.wholesale_price != null && product.price_tier === "wholesale" && (
                  <p className="mt-1.5 text-xs text-meta">
                    Harga eceran: {formatRupiah(product.retail_price)}
                  </p>
                )}
              </div>

              <p className="mt-5 text-xs leading-relaxed text-meta sm:text-sm">
                Tersedia untuk pengantaran langsung (maks. {store?.delivery_radius_km ?? 5} km) atau ambil sendiri di toko
                {hours ? ` hari ini pukul ${hours} WIB.` : "."}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-5">
              <div className="flex h-11 items-center rounded-full border border-line bg-white px-2">
                <button
                  type="button"
                  disabled={out || qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Kurangi jumlah"
                  className="flex size-8 items-center justify-center rounded-full text-navy hover:bg-rose-tint disabled:opacity-40"
                >
                  <Minus size={15} />
                </button>
                <span className="w-10 text-center text-sm font-bold text-navy tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  disabled={out || qty >= product.stock}
                  onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                  aria-label="Tambah jumlah"
                  className="flex size-8 items-center justify-center rounded-full text-navy hover:bg-rose-tint disabled:opacity-40"
                >
                  <Plus size={15} />
                </button>
              </div>

              <button
                type="button"
                disabled={out}
                onClick={() => requireBuyer(() => setConfirming(true))}
                className="btn-primary h-11 flex-1 justify-center px-6 text-sm font-bold"
              >
                <ShoppingBag size={17} />
                {out
                  ? "Stok habis"
                  : `Tambah ke keranjang · ${formatRupiah(product.price * qty)}`}
              </button>
              <ConfirmAddDialog
                product={{ name: product.name, image_url: product.image_url, unit: unitText, price: product.price }}
                qty={qty}
                stock={product.stock}
                open={confirming}
                onConfirm={handleAddToCart}
                onClose={() => setConfirming(false)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
