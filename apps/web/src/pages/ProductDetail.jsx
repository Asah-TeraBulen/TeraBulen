import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, Minus, Package, Plus, ShoppingBag } from "lucide-react";
import { PRODUCTS } from "../lib/mockData.js";
import { addToCart } from "../lib/cart.js";
import { formatRupiah } from "../lib/format.js";
import { Badge, StockBadge, useToast } from "../components/ui.jsx";

export default function ProductDetail() {
  const { id } = useParams();
  const toast = useToast();
  const [qty, setQty] = useState(1);

  const product = PRODUCTS.find((p) => p.id === id) || PRODUCTS[0];
  const out = product.stock_status === "out" || product.stock === 0;
  const unitText = product.unit_label || product.unit;

  function handleAddToCart() {
    for (let i = 0; i < qty; i++) {
      addToCart({
        id: product.id,
        name: product.name,
        unit: unitText,
        price: product.price,
      });
    }
    toast?.(`${qty}x${product.name} masuk keranjang`);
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
          {/* Foto Produk */}
          <div className="lg:col-span-5">
            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-photo bg-pink-soft">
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

              {product.isBestseller && (
                <Badge tone="accent" className="absolute top-3 left-3">
                  Terlaris
                </Badge>
              )}
            </div>
          </div>

          {/* Detail & Aksi Beli */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-rose-tint px-3 py-1 text-xs font-semibold text-navy">
                  {product.category}
                </span>
                <StockBadge
                  status={product.stock_status || (out ? "out" : "in")}
                  stock={product.stock}
                />
              </div>

              <h1 className="mt-3 text-2xl font-bold text-navy sm:text-3xl">
                {product.name}
              </h1>
              <p className="mt-1 text-xs text-meta sm:text-sm">
                Satuan: {unitText}
              </p>

              <div className="mt-5 rounded-2xl bg-cream p-4">
                <p className="text-xs text-meta">Harga eceran</p>
                <p className="mt-0.5 text-2xl font-extrabold text-navy tabular-nums sm:text-3xl">
                  {formatRupiah(product.price)}
                </p>
                {product.wholesalePrice && (
                  <p className="mt-1.5 text-xs font-semibold text-ok">
                    Harga khusus akun warung:{" "}
                    {formatRupiah(product.wholesalePrice)}
                  </p>
                )}
              </div>

              <p className="mt-5 text-xs leading-relaxed text-meta sm:text-sm">
                Tersedia untuk pengantaran langsung dari Toko Tera’ Bulen (maks.
                5 km) atau ambil sendiri di toko setiap hari pukul 07.00–21.00
                WIB.
              </p>
            </div>

            {/* Pemilih Jumlah & Tombol Tambah */}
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
                onClick={handleAddToCart}
                className="btn-primary h-11 flex-1 justify-center px-6 text-sm font-bold"
              >
                <ShoppingBag size={17} />
                {out
                  ? "Stok habis"
                  : `Tambah ke keranjang · ${formatRupiah(product.price * qty)}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
