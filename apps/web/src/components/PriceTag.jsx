import { formatRupiah } from "../lib/format.js";

// Akun warung: harga biasa dicoret di atas harga warung. Harga sama tidak dicoret agar tidak menyesatkan.
export default function PriceTag({ product, className = "" }) {
  const main = `font-bold text-navy tabular-nums ${className}`;
  if (product.price_tier !== "wholesale" || !(product.retail_price > product.price)) {
    return <p className={main}>{formatRupiah(product.price)}</p>;
  }
  return (
    <div>
      <p className="text-xs text-meta tabular-nums">
        <span className="sr-only">Harga biasa </span>
        <s className="decoration-red-600 decoration-2">
          {formatRupiah(product.retail_price)}
        </s>
      </p>
      <p className={main}>
        <span className="sr-only">Harga warung </span>
        <span>{formatRupiah(product.price)}</span>
      </p>
    </div>
  );
}
