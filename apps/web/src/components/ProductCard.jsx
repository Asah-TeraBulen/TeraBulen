import { useState } from "react";
import { Link } from "react-router";
import { Package, Plus } from "lucide-react";
import { addToCart } from "../lib/cart.js";
import { useRequireBuyer } from "../lib/auth.jsx";
import { formatRupiah } from "../lib/format.js";
import { Badge, StockBadge, useToast } from "./ui.jsx";
import ConfirmAddDialog from "./ConfirmAddDialog.jsx";

// C-04: foto latar putih di dalam kartu, tombol + rose di pojok foto, harga di atas nama.
export default function ProductCard({ product, eager = false, badge }) {
  const toast = useToast();
  const out = product.stock_status === "out" || product.stock === 0;
  const displayBadge = badge || (product.isBestseller ? "Terlaris" : null);
  const unitText = product.unit_label || product.unit;

  const [confirming, setConfirming] = useState(false);
  const requireBuyer = useRequireBuyer();

  function ask(e) {
    e.preventDefault();
    e.stopPropagation();
    requireBuyer(() => setConfirming(true));
  }

  function add(n) {
    addToCart({
      id: product.id,
      name: product.name,
      unit: unitText,
      price: product.price,
      image_url: product.image_url,
        stock: product.stock,
    }, n);
    toast(`${n}x ${product.name} masuk keranjang`);
  }

  return (
    <article className="card relative flex h-full flex-col p-2 transition hover:shadow-sm">
      <div className="relative">
        <Link to={`/produk/${product.id}`} className="block">
          <ProductImage src={product.image_url} eager={eager} />
        </Link>
        {displayBadge && (
          <Badge
            tone="accent"
            className="pointer-events-none absolute top-2 left-2"
          >
            {displayBadge}
          </Badge>
        )}
        <button
          type="button"
          onClick={ask}
          disabled={out}
          aria-label={`Tambah ${product.name} ke keranjang`}
          className="absolute right-2 bottom-2 z-10 flex size-11 items-center justify-center rounded-full bg-rose text-white shadow-soft transition-[background-color,scale] hover:bg-rose-pressed active:scale-95 disabled:opacity-40 lg:size-9"
        >
          <Plus size={20} strokeWidth={2.5} aria-hidden />
        </button>
      </div>

      <Link
        to={`/produk/${product.id}`}
        className="flex flex-1 flex-col items-start gap-1 px-1 pt-2 pb-1"
      >
        <p className="text-title font-bold text-navy tabular-nums">
          {formatRupiah(product.price)}
        </p>
        <h3 className="line-clamp-2 font-medium" title={product.name}>
          {product.name}
        </h3>
        <p className="text-meta text-meta lg:text-meta-d">{unitText}</p>
        <div className="mt-auto flex flex-wrap gap-1 pt-1">
          {product.price_tier === "wholesale" && (
            <Badge tone="active">Harga warung</Badge>
          )}
          <StockBadge
            status={product.stock_status || (out ? "out" : "in")}
            stock={product.stock}
          />
        </div>
      </Link>

      <ConfirmAddDialog
        product={{ name: product.name, image_url: product.image_url, unit: unitText, price: product.price }}
        qty={1}
        stock={product.stock ?? undefined}
        open={confirming}
        onConfirm={add}
        onClose={() => setConfirming(false)}
      />
    </article>
  );
}

function ProductImage({ src, eager }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-photo bg-white">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
          className="size-full object-contain p-2 mix-blend-multiply"
        />
      ) : (
        <Package
          size={24}
          strokeWidth={1.5}
          className="text-muted"
          aria-hidden
        />
      )}
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="card p-2" aria-hidden>
      <div className="aspect-square rounded-photo bg-pink-soft" />
      <div className="space-y-2 px-1 pt-2 pb-1">
        <div className="h-5 w-1/2 rounded bg-pink-soft" />
        <div className="h-4 w-4/5 rounded bg-pink-soft" />
        <div className="h-3 w-1/3 rounded bg-pink-soft" />
        <div className="h-5 w-16 rounded-full bg-pink-soft" />
      </div>
    </div>
  );
}
